import os
import re
from flask import Flask, render_template, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from dotenv import load_dotenv

# Load environment variables from .env (we won't modify .env)
load_dotenv()

app = Flask(__name__)
app.config['SECRET_KEY'] = os.getenv("SECRET_KEY", "dev-secret")

# Prefer DATABASE_URL if present (honor your locked .env). Otherwise build from DB_* vars.
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
if DATABASE_URL:
    app.config['SQLALCHEMY_DATABASE_URI'] = DATABASE_URL
else:
    DB_USER = os.getenv("DB_USER", "")
    DB_PASSWORD = os.getenv("DB_PASSWORD", "")
    DB_HOST = os.getenv("DB_HOST", "localhost")
    DB_PORT = os.getenv("DB_PORT", "3306")
    DB_NAME = os.getenv("DB_NAME", "")
    # build only if we have enough info
    if DB_USER and DB_PASSWORD and DB_NAME:
        app.config['SQLALCHEMY_DATABASE_URI'] = f"mysql+pymysql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
    else:
        # fallback to sqlite (safe local dev)
        app.config['SQLALCHEMY_DATABASE_URI'] = "sqlite:///recipes.db"

app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)

# ---- Models ----
class Recipe(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    ingredients = db.Column(db.String(255), nullable=False)
    instructions = db.Column(db.Text, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "ingredients": self.ingredients,
            "instructions": self.instructions
        }

# Create tables (wrapped in app context)
with app.app_context():
    try:
        db.create_all()
    except Exception as e:
        # log to console, but don't crash on import
        app.logger.exception("db.create_all() failed: %s", e)

# ---- Routes ----
@app.route("/")
def home():
    # render template if exists; otherwise return a simple message
    try:
        return render_template("index.html")
    except Exception:
        return jsonify({"message": "Frontend template missing — visit /recipes or use API endpoints."})

@app.route("/recipes")
def get_recipes():
    try:
        recipes = Recipe.query.all()
        return jsonify([r.to_dict() for r in recipes])
    except Exception as e:
        app.logger.exception("Error fetching recipes")
        return jsonify({"error": str(e)}), 500

@app.route("/add", methods=["POST"])
def add_recipe():
    try:
        data = request.get_json(silent=True)
        if not data:
            return jsonify({"error": "Invalid or missing JSON body"}), 400
        name = data.get("name")
        ingredients = data.get("ingredients", "")
        instructions = data.get("instructions", "")
        if not name or not instructions:
            return jsonify({"error": "Missing required fields: 'name' and 'instructions'"}), 400

        new_recipe = Recipe(name=name, ingredients=ingredients, instructions=instructions)
        db.session.add(new_recipe)
        db.session.commit()
        return jsonify({"message": "Recipe added successfully!", "id": new_recipe.id})
    except Exception as e:
        app.logger.exception("Error in /add")
        return jsonify({"error": str(e)}), 500

# Local-only debug route to verify which DB URI / env vars are being used.
# Passwords are masked for safety.
@app.route("/_debug_config")
def debug_config():
    uri = app.config.get("SQLALCHEMY_DATABASE_URI", "")
    try:
        masked = re.sub(r"://([^:]+):([^@]+)@", r"://\1:***@", uri)
    except Exception:
        masked = uri
    return jsonify({
        "SQLALCHEMY_DATABASE_URI": masked,
        "DB_USER": os.getenv("DB_USER"),
        "DB_NAME": os.getenv("DB_NAME"),
        "DATABASE_URL_provided": bool(os.getenv("DATABASE_URL"))
    })

# Global JSON error handler so frontend never receives an HTML error page by mistake
@app.errorhandler(Exception)
def handle_exception(e):
    app.logger.exception("Unhandled exception: %s", e)
    # Return JSON for any unhandled exception
    return jsonify({"error": str(e)}), 500

if __name__ == "__main__":
    # When running directly (python app.py) this will start the dev server.
    app.run(host="0.0.0.0", port=5000, debug=True)
