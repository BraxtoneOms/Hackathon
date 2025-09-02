const ingredientInput = document.getElementById("ingredientInput");
const addBtn = document.getElementById("addBtn");
const chips = document.getElementById("chips");
const getBtn = document.getElementById("getBtn");
const results = document.getElementById("results");
const status = document.getElementById("status");
const seedBtn = document.getElementById("seedBtn");

let ingredients = [];

function renderChips() {
  chips.innerHTML = "";
  ingredients.forEach((ing, idx) => {
    const d = document.createElement("div");
    d.className = "chip";
    d.innerHTML = `${ing} <button class="btn-close btn-close-white btn-sm ms-2" aria-label="Remove"></button>`;
    d.querySelector("button").addEventListener("click", () => {
      ingredients.splice(idx,1);
      renderChips();
    });
    chips.appendChild(d);
  });
}

addBtn.addEventListener("click", () => {
  const val = ingredientInput.value.trim();
  if (!val) return;
  // allow comma separated
  val.split(",").map(s => s.trim()).forEach(s => {
    if (s && !ingredients.includes(s)) ingredients.push(s);
  });
  ingredientInput.value = "";
  renderChips();
});

ingredientInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); addBtn.click(); }
});

getBtn.addEventListener("click", async () => {
  if (ingredients.length === 0) {
    status.innerHTML = `<div class="alert alert-warning">Add at least one ingredient</div>`;
    return;
  }
  status.innerHTML = `<div class="spinner-border spinner-border-sm" role="status"></div> Searching...`;
  results.innerHTML = "";
  try {
    const resp = await fetch("/api/recommend", {
      method:"POST",
      headers: {"Content-Type":"application/json"},
      body: JSON.stringify({ingredients})
    });
    const data = await resp.json();
    if (data.error) {
      status.innerHTML = `<div class="alert alert-danger">${data.error}</div>`;
      return;
    }
    status.innerHTML = `<div class="text-success">Found ${data.results.length} recipes — ${data.local_count} from DB, ${data.ai_count} generated</div>`;
    renderResults(data.results);
  } catch (e) {
    status.innerHTML = `<div class="alert alert-danger">Request failed: ${e}</div>`;
  }
});

function renderResults(list) {
  results.innerHTML = "";
  if (!list || list.length === 0) {
    results.innerHTML = `<div class="col-12"><div class="alert alert-info">No recipes found. Try seeding sample recipes or add ingredients and try again.</div></div>`;
    return;
  }
  list.forEach(r => {
    const col = document.createElement("div");
    col.className = "col-md-6 col-lg-4";
    const card = document.createElement("div");
    card.className = "card recipe-card p-3 h-100";
    card.innerHTML = `
      <div class="d-flex justify-content-between align-items-start">
        <h5 class="card-title mb-1">${r.title}</h5>
        <small class="text-muted">${r.source}</small>
      </div>
      <p class="mb-1 text-truncate">${r.instructions?.slice(0,120) || ''}...</p>
      <div class="mb-2"></div>
      <div class="d-flex gap-1 flex-wrap mb-2"></div>
      <div class="mt-auto d-flex justify-content-between">
        <button class="btn btn-sm btn-outline-primary view-btn">View</button>
      </div>
    `;
    // ingredients badges
    const badgeContainer = card.querySelector("div.d-flex.gap-1");
    (r.ingredients || []).slice(0,6).forEach(ing => {
      const b = document.createElement("span");
      b.className = "badge badge-ingredient px-2 py-1";
      b.textContent = ing;
      badgeContainer.appendChild(b);
    });
    card.querySelector(".view-btn").addEventListener("click", ()=> openModal(r));
    col.appendChild(card);
    results.appendChild(col);
  });
}

function openModal(r) {
  const modalTitle = document.getElementById("modalTitle");
  const modalIngredients = document.getElementById("modalIngredients");
  const modalInstructions = document.getElementById("modalInstructions");
  const modalSource = document.getElementById("modalSource");
  modalTitle.textContent = r.title;
  modalIngredients.innerHTML = "";
  (r.ingredients || []).forEach(i=>{
    const li = document.createElement("li"); li.textContent = i;
    modalIngredients.appendChild(li);
  });
  modalInstructions.textContent = r.instructions || "";
  modalSource.textContent = `Source: ${r.source || "unknown"}`;
  const bsModal = new bootstrap.Modal(document.getElementById('recipeModal'));
  bsModal.show();
}

seedBtn.addEventListener("click", async () => {
  status.innerHTML = `<div class="spinner-border spinner-border-sm" role="status"></div> Seeding...`;
  try {
    const resp = await fetch("/api/seed");
    const data = await resp.json();
    status.innerHTML = `<div class="text-success">Seeded sample recipes. Click Get Recipes to find them.</div>`;
  } catch (e) {
    status.innerHTML = `<div class="alert alert-danger">Seed failed: ${e}</div>`;
  }
});
