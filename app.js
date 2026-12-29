(() => {
  "use strict";

  const STORAGE_KEY = "petcare-records-v1";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const todayISO = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  };
  const blankPet = () => ({
    name: "", breed: "", sex: "", color: "", birthDate: "", microchip: "", neutered: "",
    allergies: "", restrictions: "", photo: "", gallery: [],
    vetName: "", vetPhone: "", vetAddress: "", emergencyName: "", emergencyPhone: "", emergencyAddress: ""
  });
  const initialData = () => ({
    version: 1,
    pet: blankPet(),
    vaccines: [],
    medications: [],
    weights: [],
    records: []
  });

  const StorageService = {
    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return initialData();
        if (raw.length > 5 * 1024 * 1024) throw new Error("Os dados locais excedem o limite permitido.");
        const parsed = JSON.parse(raw);
        return validateImportedData(parsed);
      } catch (error) {
        console.warn("Não foi possível carregar os dados locais:", error.message);
        setTimeout(() => toast("Os dados locais estavam inválidos e foram restaurados com segurança.", true), 0);
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch (_) {}
        return initialData();
      }
    },
    save(nextData) {
      try {
        const validated = validateImportedData(nextData);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(validated));
        return true;
      } catch (error) {
        console.warn("Não foi possível salvar os dados:", error.message);
        toast(error.name === "QuotaExceededError" || /quota|storage/i.test(error.message)
          ? "Armazenamento cheio. Remova fotos ou exporte um backup."
          : "Não foi possível salvar os dados neste navegador.", true);
        return false;
      }
    }
  };

  const MAX_TEXT = {
    name: 80, breed: 80, sex: 20, color: 80, microchip: 80, neutered: 10,
    allergies: 500, restrictions: 500, vetName: 120, vetPhone: 30,
    vetAddress: 300, emergencyName: 120, emergencyPhone: 30, emergencyAddress: 300,
    title: 120, provider: 120, description: 2000, notes: 1000, manufacturer: 120,
    clinic: 120, dose: 100
  };

  function cleanString(value, maxLength = 2000) {
    if (typeof value !== "string") return "";
    return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").slice(0, maxLength);
  }

  function isISODate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = parseDate(value);
    return Boolean(date);
  }

  function validateImportedData(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Estrutura do backup inválida.");
    const petInput = input.pet;
    if (!petInput || typeof petInput !== "object" || Array.isArray(petInput)) throw new Error("Perfil do pet inválido.");
    const pet = blankPet();
    for (const key of Object.keys(pet)) {
      if (key === "gallery") continue;
      const value = petInput[key];
      if (value !== undefined && typeof value !== "string") throw new Error(`Campo inválido no perfil: ${key}`);
      pet[key] = cleanString(value || "", MAX_TEXT[key] || 2000);
    }
    if (pet.birthDate && (!isISODate(pet.birthDate) || parseDate(pet.birthDate) > parseDate(todayISO()))) {
      throw new Error("Data de nascimento inválida.");
    }
    if (pet.neutered && !["yes", "no"].includes(pet.neutered)) pet.neutered = "";
    if (pet.sex && !["Fêmea", "Macho"].includes(pet.sex)) pet.sex = "";
    if (pet.photo !== "" && !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=\r\n]+$/.test(pet.photo)) {
      pet.photo = "";
    }
    if (petInput.gallery !== undefined && !Array.isArray(petInput.gallery)) throw new Error("Galeria inválida.");
    pet.gallery = (petInput.gallery || []).slice(0, 20).filter(photo =>
      typeof photo === "string" && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=\r\n]+$/.test(photo) && photo.length <= 2 * 1024 * 1024
    );

    const validateArray = (key, validator, maxItems) => {
      const list = input[key];
      if (!Array.isArray(list) || list.length > maxItems) throw new Error(`Lista inválida: ${key}`);
      return list.map((item, index) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error(`Item inválido em ${key}.`);
        return validator(item, index);
      });
    };
    const validateIdAndStrings = (item, allowedKeys) => {
      const output = {};
      for (const key of allowedKeys) {
        const value = item[key];
        if (value !== undefined && typeof value !== "string" && key !== "weight" && key !== "duration") {
          throw new Error(`Campo inválido: ${key}`);
        }
        if (key === "id") {
          output.id = cleanString(value || "", 80);
        } else if (typeof value === "string") {
          output[key] = cleanString(value, MAX_TEXT[key] || 2000);
        }
      }
      if (!output.id) output.id = newId();
      return output;
    };

    const vaccines = validateArray("vaccines", item => {
      const record = validateIdAndStrings(item, ["id", "name", "date", "nextDate", "manufacturer", "clinic", "notes"]);
      if (typeof record.name !== "string" || !record.name || !isISODate(record.date) || !isISODate(record.nextDate)) throw new Error("Vacina inválida.");
      if (parseDate(record.nextDate) < parseDate(record.date)) throw new Error("Previsão de vacina inválida.");
      return record;
    }, 500);
    const medications = validateArray("medications", item => {
      const record = validateIdAndStrings(item, ["id", "name", "dose", "date", "duration", "notes"]);
      if (typeof record.name !== "string" || !record.name || !isISODate(record.date)) throw new Error("Medicamento inválido.");
      if (item.duration !== undefined && typeof item.duration !== "string" && typeof item.duration !== "number") throw new Error("Duração inválida.");
      record.duration = Number(item.duration ?? record.duration);
      if (![30, 60, 90].includes(record.duration)) throw new Error("Duração inválida.");
      record.nextDate = addDays(record.date, record.duration);
      return record;
    }, 500);
    const weights = validateArray("weights", item => {
      const record = validateIdAndStrings(item, ["id", "weight", "date", "notes", "age"]);
      const weight = typeof item.weight === "number" ? item.weight : Number(String(item.weight || "").replace(",", "."));
      if (!Number.isFinite(weight) || weight <= 0 || weight > 500 || !isISODate(record.date)) throw new Error("Pesagem inválida.");
      record.weight = weight;
      record.age = cleanString(item.age || "", 30);
      return record;
    }, 1000);
    const records = validateArray("records", item => {
      const record = validateIdAndStrings(item, ["id", "type", "date", "title", "provider", "description"]);
      if (!["consultation", "exam", "note"].includes(record.type) || !isISODate(record.date) || !record.title) throw new Error("Registro do prontuário inválido.");
      return record;
    }, 1000);
    return { version: 1, pet, vaccines, medications, weights, records };
  }

  function readSavedData() {
    return StorageService.load();
  }

  let data = readSavedData();
  let modalKind = "";
  let editingId = null;
  let modalTrigger = null;
  const tabNames = {
    overview: "Visão geral", profile: "Perfil do pet", vaccines: "Vacinas",
    medications: "Remédios", weight: "Peso", records: "Prontuário"
  };

  function saveData() {
    return StorageService.save(data);
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function parseDate(value) {
    if (!value) return null;
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function formatDate(value, options = { day: "numeric", month: "short", year: "numeric" }) {
    const date = parseDate(value);
    return date ? new Intl.DateTimeFormat("pt-BR", options).format(date) : "Não informado";
  }

  function daysUntil(value) {
    const date = parseDate(value);
    const today = parseDate(todayISO());
    if (!date || !today) return null;
    return Math.round((date - today) / 86400000);
  }

  function statusFor(value) {
    const days = daysUntil(value);
    if (days === null) return { key: "unknown", label: "Sem previsão", days: null };
    if (days < 0) return { key: "overdue", label: "Atrasado", days };
    if (days <= 15) return { key: "soon", label: days === 0 ? "Vence hoje" : "Vence em breve", days };
    return { key: "ok", label: "Em dia", days };
  }

  function addDays(value, days) {
    const date = parseDate(value);
    if (!date) return "";
    date.setDate(date.getDate() + Number(days));
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  function calculateAge(birthDate, atDate = todayISO()) {
    const birth = parseDate(birthDate);
    const at = parseDate(atDate);
    if (!birth || !at || birth > at) return "";
    let months = (at.getFullYear() - birth.getFullYear()) * 12 + at.getMonth() - birth.getMonth();
    if (at.getDate() < birth.getDate()) months -= 1;
    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;
    if (years === 0) return `${remainingMonths} ${remainingMonths === 1 ? "mês" : "meses"}`;
    if (remainingMonths === 0) return `${years} ${years === 1 ? "ano" : "anos"}`;
    return `${years} ${years === 1 ? "ano" : "anos"} e ${remainingMonths} ${remainingMonths === 1 ? "mês" : "meses"}`;
  }

  function newId() {
    return globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function normalizePhone(value) {
    return String(value || "").replace(/[^\d()+\-.\s]/g, "").slice(0, 30);
  }

  function isValidPhone(value) {
    if (!value) return true;
    const digits = value.replace(/\D/g, "");
    return digits.length >= 8 && digits.length <= 15;
  }

  function phoneHref(value) {
    const digits = String(value || "").replace(/\D/g, "");
    return digits ? `tel:+${digits}` : "";
  }

  function toast(message, isError = false) {
    const item = document.createElement("div");
    item.className = `toast${isError ? " error" : ""}`;
    item.textContent = message;
    $("#toastRegion").append(item);
    setTimeout(() => item.remove(), 3600);
  }

  function changeTab(tab) {
    if (!tabNames[tab]) return;
    $$(".page-section").forEach(section => section.classList.toggle("active", section.id === `tab-${tab}`));
    $$(".nav-link, .mobile-nav-link").forEach(button => button.classList.toggle("active", button.dataset.tab === tab));
    $("#crumbCurrent").textContent = tabNames[tab];
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function makeUpcomingItems() {
    const items = [
      ...data.vaccines.map(item => ({ ...item, category: "Vacina", date: item.nextDate, icon: "✚" })),
      ...data.medications.map(item => ({ ...item, category: "Medicamento", date: item.nextDate, icon: "◉" }))
    ].filter(item => item.date).sort((a, b) => a.date.localeCompare(b.date));
    return items;
  }

  function statusClass(status) {
    return status.key === "overdue" ? "red" : status.key === "soon" ? "yellow" : "";
  }

  function renderAlerts() {
    const items = makeUpcomingItems();
    const counts = {
      overdue: items.filter(item => statusFor(item.date).key === "overdue").length,
      soon: items.filter(item => statusFor(item.date).key === "soon").length,
      ok: items.filter(item => statusFor(item.date).key === "ok").length
    };
    const cards = [
      { key: "ok", label: "EM DIA", icon: "✓", detail: "proteção ativa", color: "green" },
      { key: "soon", label: "VENCE EM 15 DIAS", icon: "◷", detail: "precisa de atenção", color: "yellow" },
      { key: "overdue", label: "ATRASADAS", icon: "!", detail: "agende uma dose", color: "red" }
    ];
    $("#alertCards").innerHTML = cards.map(card => `
      <article class="alert-card ${card.color}">
        <div class="alert-top"><span class="alert-label">${card.label}</span><span class="alert-icon">${card.icon}</span></div>
        <div class="alert-count">${counts[card.key]}</div><span class="alert-foot">${card.detail}</span>
      </article>`).join("");
  }

  function photoMarkup(photo, className = "pet-photo", alt = "Foto do pet") {
    return photo
      ? `<img class="${className}" src="${escapeHtml(photo)}" alt="${escapeHtml(alt)}">`
      : `<div class="${className}" role="img" aria-label="${escapeHtml(alt)}">🐶</div>`;
  }

  function renderPetSummary() {
    const pet = data.pet;
    const name = pet.name || "Seu pet";
    const age = calculateAge(pet.birthDate);
    const description = [pet.breed || "Raça não informada", age ? `• ${age}` : ""].filter(Boolean).join(" ");
    $(".pet-name-text").textContent = pet.name || "seu pet";
    $("#topAvatar").textContent = pet.photo ? "" : "🐶";
    if (pet.photo) $("#topAvatar").innerHTML = `<img src="${escapeHtml(pet.photo)}" alt="" class="top-avatar-photo">`;
    else $("#topAvatar").innerHTML = "🐶";
    $("#petSummary").innerHTML = `
      <div class="pet-summary">${photoMarkup(pet.photo)}<div><h3>${escapeHtml(name)}</h3><p>${escapeHtml(description)}</p></div></div>
      <div class="pet-tags"><span class="tag">${escapeHtml(pet.sex || "Sexo não informado")}</span><span class="tag">${escapeHtml(pet.color || "Pelagem não informada")}</span>${pet.neutered ? `<span class="tag green-tag">${pet.neutered === "yes" ? "Castrado(a)" : "Não castrado(a)"}</span>` : ""}</div>`;
  }

  function relativeDate(value) {
    const days = daysUntil(value);
    if (days === null) return "Data não informada";
    if (days < 0) return `Atrasado há ${Math.abs(days)} ${Math.abs(days) === 1 ? "dia" : "dias"}`;
    if (days === 0) return "Hoje";
    if (days === 1) return "Amanhã";
    return `Em ${days} dias`;
  }

  function renderUpcoming() {
    const items = makeUpcomingItems().slice(0, 3);
    $("#upcomingList").innerHTML = items.length ? items.map(item => {
      const status = statusFor(item.date);
      const cls = statusClass(status);
      return `<div class="upcoming-item"><div class="upcoming-mark ${cls}">${item.icon}</div><div class="upcoming-info"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.category)} · ${escapeHtml(relativeDate(item.date))}</span></div><span class="upcoming-date">${escapeHtml(formatDate(item.date, { day: "numeric", month: "short" }))}</span></div>`;
    }).join("") : `<div class="empty-state"><strong>Nenhum cuidado agendado</strong>Registre uma vacina ou medicamento para acompanhar as próximas doses.</div>`;
  }

  function renderEmergency() {
    const pet = data.pet;
    const vetPhone = normalizePhone(pet.vetPhone);
    const emergencyPhone = normalizePhone(pet.emergencyPhone);
    const contact = pet.vetName || pet.vetPhone || pet.vetAddress
      ? `<div class="emergency-line"><strong>${escapeHtml(pet.vetName || "Veterinário de confiança")}</strong>${vetPhone ? ` · ${phoneHref(vetPhone) ? `<a href="${phoneHref(vetPhone)}">${escapeHtml(vetPhone)}</a>` : escapeHtml(vetPhone)}` : ""}${pet.vetAddress ? `<br>${escapeHtml(pet.vetAddress)}` : ""}</div>`
      : `<div class="emergency-line">Adicione o contato do veterinário de confiança no perfil.</div>`;
    const emergency = pet.emergencyName || pet.emergencyPhone || pet.emergencyAddress
      ? `<div class="emergency-line"><strong>${escapeHtml(pet.emergencyName || "Clínica 24h")}</strong>${emergencyPhone ? ` · ${phoneHref(emergencyPhone) ? `<a href="${phoneHref(emergencyPhone)}">${escapeHtml(emergencyPhone)}</a>` : escapeHtml(emergencyPhone)}` : ""}${pet.emergencyAddress ? `<br>${escapeHtml(pet.emergencyAddress)}` : ""}</div>`
      : "";
    $("#emergencySummary").innerHTML = contact + emergency;
  }

  function makeChart(weights, large = false) {
    if (!weights.length) return `<div class="chart-empty">Adicione pesagens para visualizar o gráfico.</div>`;
    const ordered = [...weights].sort((a, b) => a.date.localeCompare(b.date));
    const width = 600;
    const height = large ? 290 : 150;
    const pad = { left: 43, right: 16, top: 17, bottom: 30 };
    const values = ordered.map(item => Number(item.weight));
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = maxVal - minVal || Math.max(maxVal * .15, 1);
    const low = Math.max(0, minVal - range * .18);
    const high = maxVal + range * .18;
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;
    const points = ordered.map((item, index) => {
      const x = ordered.length === 1 ? pad.left + plotW / 2 : pad.left + (index / (ordered.length - 1)) * plotW;
      const y = pad.top + ((high - Number(item.weight)) / (high - low)) * plotH;
      return { x, y, item };
    });
    const line = points.map((point, index) => `${index ? "L" : "M"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
    const ticks = 4;
    const grid = Array.from({ length: ticks + 1 }, (_, index) => {
      const y = pad.top + index * plotH / ticks;
      const label = (high - index * (high - low) / ticks).toFixed(1);
      return `<line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="#edf1ed" stroke-width="1"/><text x="${pad.left - 8}" y="${y + 3}" text-anchor="end" fill="#9ba69f" font-size="10">${label}</text>`;
    }).join("");
    const markers = points.map(point => `<circle cx="${point.x}" cy="${point.y}" r="${large ? 4 : 3.5}" fill="#fff" stroke="#298b68" stroke-width="2.5"><title>${escapeHtml(formatDate(point.item.date))}: ${escapeHtml(point.item.weight)} kg</title></circle>`).join("");
    const labels = points.map((point, index) => {
      if (ordered.length > 7 && index % Math.ceil(ordered.length / 6) !== 0 && index !== ordered.length - 1) return "";
      return `<text x="${point.x}" y="${height - 7}" text-anchor="middle" fill="#9ba69f" font-size="9">${escapeHtml(formatDate(point.item.date, { day: "numeric", month: "short" }))}</text>`;
    }).join("");
    return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Gráfico de evolução do peso em quilogramas">${grid}<path d="${line}" fill="none" stroke="#3b9a73" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${markers}${labels}</svg>`;
  }

  function renderWeight() {
    const ordered = [...data.weights].sort((a, b) => a.date.localeCompare(b.date));
    const latest = ordered[ordered.length - 1];
    const first = ordered[0];
    const change = latest && first ? Number(latest.weight) - Number(first.weight) : null;
    $("#weightStats").innerHTML = `
      <div class="weight-summary"><p class="eyebrow">PESO ATUAL</p><strong>${latest ? `${escapeHtml(latest.weight)} kg` : "—"}</strong><span>${latest ? `Em ${escapeHtml(formatDate(latest.date))}` : "Sem pesagens"}</span></div>
      <div class="weight-summary"><p class="eyebrow">VARIAÇÃO TOTAL</p><strong>${change === null ? "—" : `${change > 0 ? "+" : ""}${change.toFixed(1)} kg`}</strong><span>${ordered.length > 1 ? "Desde a primeira pesagem" : "Registre mais pesagens"}</span></div>
      <div class="weight-summary"><p class="eyebrow">PESAGENS</p><strong>${ordered.length}</strong><span>Registro${ordered.length === 1 ? "" : "s"} no histórico</span></div>`;
    $("#weightChart").innerHTML = makeChart(ordered, true);
    $("#weightMiniChart").innerHTML = makeChart(ordered.slice(-8), false);
    $("#weightList").innerHTML = ordered.length ? [...ordered].reverse().map(item => `
      <div class="record-row"><div class="record-symbol">⌁</div><div class="record-main"><strong>${escapeHtml(item.weight)} kg</strong><span>${item.age ? `Idade na época: ${escapeHtml(item.age)}` : "Idade não informada"}${item.notes ? ` · ${escapeHtml(item.notes)}` : ""}</span></div><span class="record-date">${escapeHtml(formatDate(item.date))}</span><div class="row-actions"><button class="row-action" data-edit="weight" data-id="${escapeHtml(item.id)}" aria-label="Editar pesagem">✎</button><button class="row-action" data-delete="weight" data-id="${escapeHtml(item.id)}" aria-label="Excluir pesagem">×</button></div></div>`).join("") : `<div class="empty-state"><strong>Seu histórico começa aqui</strong>Adicione a primeira pesagem do seu pet.</div>`;
  }

  function renderProfile() {
    const pet = data.pet;
    const values = [
      ["Raça", pet.breed], ["Sexo", pet.sex], ["Cor / pelagem", pet.color],
      ["Nascimento", pet.birthDate ? `${formatDate(pet.birthDate)}${calculateAge(pet.birthDate) ? ` · ${calculateAge(pet.birthDate)}` : ""}` : ""],
      ["Microchip / RGA", pet.microchip], ["Castração", pet.neutered === "yes" ? "Castrado(a)" : pet.neutered === "no" ? "Não castrado(a)" : ""],
      ["Alergias", pet.allergies], ["Restrições", pet.restrictions]
    ];
    const name = pet.name || "Seu pet";
    $("#profileContent").innerHTML = `
      <div class="profile-grid">
        <article class="card profile-hero">${photoMarkup(pet.photo, "pet-photo", `Foto de ${name}`)}<div><p class="eyebrow">NOSSO AMOR DE QUATRO PATAS</p><h2>${escapeHtml(name)}</h2><p>${escapeHtml(pet.breed || "Raça não informada")}${pet.birthDate ? ` · ${escapeHtml(calculateAge(pet.birthDate))}` : ""}</p></div></article>
        <article class="card profile-details"><p class="eyebrow">INFORMAÇÕES</p><h2>Dados do pet</h2><div class="detail-grid">${values.map(([label, value]) => `<div><div class="detail-label">${label}</div><div class="detail-value">${escapeHtml(value || "Não informado")}</div></div>`).join("")}</div></article>
        <article class="card gallery-card"><div class="card-heading"><div><p class="eyebrow">MOMENTOS ESPECIAIS</p><h2>Galeria de fotos</h2></div><button class="text-button" data-action="add-gallery">＋ Adicionar</button></div><div class="gallery-grid">${pet.gallery.length ? pet.gallery.map((photo, index) => `<img class="gallery-photo" src="${escapeHtml(photo)}" alt="Foto ${index + 1} de ${escapeHtml(name)}">`).join("") : `<p class="gallery-empty">Suas fotos favoritas do ${escapeHtml(name)} podem ficar aqui.</p>`}<button class="gallery-add" data-action="add-gallery" aria-label="Adicionar foto">＋</button></div></article>
        <article class="card data-tools"><p class="eyebrow">SEUS DADOS, SEU CONTROLE</p><h2>Backup e impressão</h2><p>Exporte uma cópia do prontuário ou importe um backup JSON. Os dados ficam salvos apenas neste navegador.</p><div class="data-buttons"><button class="button button-outline" id="exportButton">↓ Exportar backup</button><button class="button button-outline" id="importButton">↑ Importar backup</button><input id="importFile" type="file" accept="application/json,.json" hidden><button class="button button-outline" id="profilePrintButton">⎙ Imprimir ficha</button></div></article>
      </div>`;
  }

  function renderVaccines() {
    const items = [...data.vaccines].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    const counts = {
      overdue: data.vaccines.filter(item => statusFor(item.nextDate).key === "overdue").length,
      soon: data.vaccines.filter(item => statusFor(item.nextDate).key === "soon").length,
      total: data.vaccines.length
    };
    $("#vaccineStats").innerHTML = `<div class="stat-box"><strong>${counts.total}</strong><span>Vacinas registradas</span></div><div class="stat-box"><strong>${counts.soon}</strong><span>Vencem em até 15 dias</span></div><div class="stat-box"><strong>${counts.overdue}</strong><span>Doses atrasadas</span></div>`;
    $("#vaccineList").innerHTML = renderFilteredList(items, "vaccines");
  }

  function renderMedications() {
    const items = [...data.medications].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    $("#medicationList").innerHTML = renderFilteredList(items, "medications");
  }

  function searchAndFilter(items, kind) {
    const query = ($(`[data-search="${kind}"]`)?.value || "").trim().toLocaleLowerCase("pt-BR");
    const filter = $(`[data-filter="${kind}"]`)?.value || "all";
    return items.filter(item => {
      const status = statusFor(item.nextDate);
      const text = Object.values(item).filter(value => typeof value === "string").join(" ").toLocaleLowerCase("pt-BR");
      const matchesQuery = !query || text.includes(query);
      const matchesFilter = filter === "all" ||
        (filter === "overdue" && status.key === "overdue") ||
        (filter === "soon" && status.key === "soon") ||
        (filter === "ok" && status.key === "ok");
      return matchesQuery && matchesFilter;
    });
  }

  function renderFilteredList(items, kind) {
    const filtered = searchAndFilter(items, kind);
    if (!filtered.length) return `<div class="empty-state"><strong>${items.length ? "Nenhum resultado encontrado" : "Nenhum registro por aqui"}</strong>${items.length ? "Experimente alterar a busca ou o filtro." : "Use o botão acima para adicionar o primeiro registro."}</div>`;
    return filtered.map(item => {
      const status = statusFor(item.nextDate);
      const statusLabel = status.key === "unknown" ? "Sem previsão" : status.label;
      const dose = kind === "vaccines"
        ? [item.manufacturer, item.clinic].filter(Boolean).join(" · ")
        : [item.dose, item.duration ? `${item.duration} dias` : ""].filter(Boolean).join(" · ");
      const detail = [dose, `Aplicado em ${formatDate(item.date)}`].filter(Boolean).join(" · ");
      return `<div class="record-row"><div class="record-symbol ${statusClass(status)}">${kind === "vaccines" ? "✚" : "◉"}</div><div class="record-main"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(detail)}</span></div><span class="record-date"><span class="status-pill ${statusClass(status)}">${escapeHtml(statusLabel)}</span><br>${escapeHtml(formatDate(item.nextDate))}</span><div class="row-actions"><button class="row-action" data-edit="${kind === "vaccines" ? "vaccine" : "medication"}" data-id="${escapeHtml(item.id)}" aria-label="Editar registro">✎</button><button class="row-action" data-delete="${kind}" data-id="${escapeHtml(item.id)}" aria-label="Excluir registro">×</button></div></div>`;
    }).join("");
  }

  function renderRecords() {
    const items = [...data.records].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    const query = ($('[data-search="records"]')?.value || "").trim().toLocaleLowerCase("pt-BR");
    const filter = $('[data-filter="records"]')?.value || "all";
    const filtered = items.filter(item => {
      const text = [item.title, item.type, item.description, item.provider].join(" ").toLocaleLowerCase("pt-BR");
      return (!query || text.includes(query)) && (filter === "all" || item.type === filter);
    });
    $("#allergyText").textContent = [data.pet.allergies && `Alergias: ${data.pet.allergies}`, data.pet.restrictions && `Restrições: ${data.pet.restrictions}`].filter(Boolean).join(" · ") || "Nenhuma alergia ou restrição cadastrada.";
    $("#recordTimeline").innerHTML = filtered.length ? filtered.map(item => {
      const typeLabel = { consultation: "Consulta", exam: "Exame", note: "Anotação" }[item.type] || "Registro";
      return `<article class="timeline-item"><span class="timeline-dot"></span><div class="timeline-date">${escapeHtml(formatDate(item.date))} · ${typeLabel}</div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.description || "Sem detalhes adicionais.")}</p>${item.provider ? `<div class="timeline-meta">${escapeHtml(item.provider)}</div>` : ""}<div class="row-actions"><button class="row-action" data-edit="record" data-id="${escapeHtml(item.id)}" aria-label="Editar registro">✎</button><button class="row-action" data-delete="records" data-id="${escapeHtml(item.id)}" aria-label="Excluir registro">×</button></div></article>`;
    }).join("") : `<div class="empty-state"><strong>${items.length ? "Nenhum resultado encontrado" : "Prontuário vazio"}</strong>${items.length ? "Tente outra busca ou categoria." : "Consultas, exames e anotações ficam organizados nesta linha do tempo."}</div>`;
  }

  function renderAll() {
    const now = new Date();
    const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "long" }).format(now).toLocaleUpperCase("pt-BR");
    const date = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" }).format(now);
    $(".welcome-row .eyebrow").textContent = `${weekday}, ${date}`;
    renderAlerts();
    renderPetSummary();
    renderUpcoming();
    renderEmergency();
    renderWeight();
    renderProfile();
    renderVaccines();
    renderMedications();
    renderRecords();
  }

  function field(name, label, options = {}) {
    const { type = "text", value = "", required = false, hint = "", choices = [], placeholder = "", min = "", max = "", step = "", maxlength = "" } = options;
    const full = options.full ? " full" : "";
    const escaped = escapeHtml(value);
    const effectiveMaxlength = maxlength || MAX_TEXT[name] || "";
    let control;
    if (type === "textarea") {
      control = `<textarea id="field-${name}" name="${name}" ${required ? "required" : ""} ${effectiveMaxlength ? `maxlength="${effectiveMaxlength}"` : ""} placeholder="${escapeHtml(placeholder)}">${escaped}</textarea>`;
    } else if (type === "select") {
      control = `<select id="field-${name}" name="${name}" ${required ? "required" : ""}><option value="">Selecione</option>${choices.map(choice => `<option value="${escapeHtml(choice.value)}" ${value === choice.value ? "selected" : ""}>${escapeHtml(choice.label)}</option>`).join("")}</select>`;
    } else if (type === "file") {
      control = `<input id="field-${name}" name="${name}" type="file" accept="image/jpeg,image/png,image/webp" ${options.multiple ? "multiple" : ""}>`;
    } else {
      control = `<input id="field-${name}" name="${name}" type="${type}" value="${escaped}" ${required ? "required" : ""} ${effectiveMaxlength ? `maxlength="${effectiveMaxlength}"` : ""} ${placeholder ? `placeholder="${escapeHtml(placeholder)}"` : ""} ${min ? `min="${min}"` : ""} ${max ? `max="${max}"` : ""} ${step ? `step="${step}"` : ""}>`;
    }
    return `<div class="field${full ? " full" : ""}"><label for="field-${name}">${label}${required ? " *" : ""}</label>${control}${hint ? `<span class="field-hint">${hint}</span>` : ""}</div>`;
  }

  function fieldsGrid(parts) {
    return `<div class="field-grid">${parts.join("")}</div>`;
  }

  function showModal(kind, id = null) {
    if ($("#modalBackdrop").hidden) modalTrigger = document.activeElement;
    modalKind = kind;
    editingId = id;
    const isEdit = Boolean(id);
    const modal = $("#modalBackdrop");
    const title = {
      pet: isEdit ? "Editar perfil do pet" : "Perfil do pet",
      vaccine: isEdit ? "Editar vacina" : "Registrar vacina",
      medication: isEdit ? "Editar medicamento" : "Registrar medicamento",
      weight: isEdit ? "Editar pesagem" : "Adicionar pesagem",
      record: isEdit ? "Editar prontuário" : "Adicionar ao prontuário"
    }[kind];
    $("#modalTitle").textContent = title;
    $("#modalEyebrow").textContent = kind === "pet" ? "INFORMAÇÕES DO PET" : isEdit ? "ATUALIZAR HISTÓRICO" : "NOVO REGISTRO";
    $("#modalSave").textContent = kind === "pet" ? "Salvar perfil" : isEdit ? "Salvar alterações" : "Salvar registro";
    const item = kind === "pet" ? data.pet : (kind === "vaccine" ? data.vaccines : kind === "medication" ? data.medications : kind === "weight" ? data.weights : data.records).find(entry => entry.id === id) || {};
    let fields = [];
    if (kind === "pet") {
      fields = [
        field("name", "Nome", { value: item.name, required: true }),
        field("breed", "Raça", { value: item.breed }),
        field("sex", "Sexo", { type: "select", value: item.sex, choices: [{ value: "Fêmea", label: "Fêmea" }, { value: "Macho", label: "Macho" }] }),
        field("color", "Cor / pelagem", { value: item.color }),
        field("birthDate", "Data de nascimento", { type: "date", value: item.birthDate, max: todayISO() }),
        field("microchip", "Microchip / RGA", { value: item.microchip }),
        field("neutered", "Castração", { type: "select", value: item.neutered, choices: [{ value: "yes", label: "Castrado(a)" }, { value: "no", label: "Não castrado(a)" }] }),
        field("allergies", "Alergias", { type: "textarea", value: item.allergies, full: true, placeholder: "Ex.: reação a determinado medicamento" }),
        field("restrictions", "Restrições alimentares / medicamentosas", { type: "textarea", value: item.restrictions, full: true }),
        `<div class="field full"><label for="field-photo">Foto de perfil</label><input id="field-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp"><span class="field-hint">JPEG, PNG ou WebP. Máximo de 15 MB; a imagem será redimensionada.</span></div>`,
        `<div class="field full"><label for="field-gallery">Adicionar fotos à galeria</label><input id="field-gallery" name="gallery" type="file" accept="image/jpeg,image/png,image/webp" multiple><span class="field-hint">JPEG, PNG ou WebP. Máximo de 15 MB por foto.</span></div>`,
        `<div class="field full"><p class="eyebrow">CONTATOS DE CUIDADO</p></div>`,
        field("vetName", "Veterinário de confiança", { value: item.vetName }),
        field("vetPhone", "Telefone do veterinário", { type: "tel", value: item.vetPhone }),
        field("vetAddress", "Endereço do veterinário", { value: item.vetAddress, full: true }),
        field("emergencyName", "Clínica 24h", { value: item.emergencyName }),
        field("emergencyPhone", "Telefone da clínica", { type: "tel", value: item.emergencyPhone }),
        field("emergencyAddress", "Endereço da clínica", { value: item.emergencyAddress, full: true })
      ];
    } else if (kind === "vaccine") {
      fields = [
        field("name", "Nome da vacina", { value: item.name, required: true, placeholder: "Ex.: V10, Antirrábica" }),
        field("date", "Data de aplicação", { type: "date", value: item.date || todayISO(), required: true, max: todayISO() }),
        field("nextDate", "Data da próxima dose", { type: "date", value: item.nextDate, required: true }),
        field("manufacturer", "Lote / fabricante", { value: item.manufacturer, placeholder: "Opcional" }),
        field("clinic", "Clínica / veterinário", { value: item.clinic }),
        field("notes", "Observações", { type: "textarea", value: item.notes, full: true })
      ];
    } else if (kind === "medication") {
      fields = [
        field("name", "Nome do medicamento", { value: item.name, required: true, placeholder: "Ex.: NexGard, vermífugo" }),
        field("dose", "Dose / apresentação", { value: item.dose, placeholder: "Ex.: 10 mg" }),
        field("date", "Data de administração", { type: "date", value: item.date || todayISO(), required: true, max: todayISO() }),
        field("duration", "Duração da proteção", { type: "select", value: String(item.duration || ""), required: true, choices: [{ value: "30", label: "30 dias" }, { value: "60", label: "60 dias" }, { value: "90", label: "90 dias" }] }),
        `<div class="field full"><span class="field-hint">A data de reaplicação será calculada a partir da data de administração e duração informadas.</span></div>`,
        field("notes", "Observações", { type: "textarea", value: item.notes, full: true })
      ];
    } else if (kind === "weight") {
      fields = [
        field("weight", "Peso (kg)", { type: "number", value: item.weight, required: true, min: "0.01", step: "0.01", placeholder: "Ex.: 8,5" }),
        field("date", "Data da pesagem", { type: "date", value: item.date || todayISO(), required: true, max: todayISO() }),
        `<div class="field full"><span class="field-hint">Idade calculada com base na data de nascimento do perfil.</span></div>`,
        field("notes", "Observações", { type: "text", value: item.notes, full: true, placeholder: "Opcional" })
      ];
    } else {
      fields = [
        field("type", "Categoria", { type: "select", value: item.type || "consultation", required: true, choices: [{ value: "consultation", label: "Consulta" }, { value: "exam", label: "Exame" }, { value: "note", label: "Anotação" }] }),
        field("date", "Data", { type: "date", value: item.date || todayISO(), required: true, max: todayISO() }),
        field("title", "Título", { value: item.title, required: true, placeholder: "Ex.: Consulta de rotina" }),
        field("provider", "Clínica / profissional", { value: item.provider }),
        field("description", "Sintomas, diagnóstico, prescrição ou anotações", { type: "textarea", value: item.description, full: true })
      ];
    }
    $("#modalFields").innerHTML = fieldsGrid(fields);
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(() => $("#modalFields input:not([type=file]), #modalFields select")?.focus(), 0);
  }

  function closeModal() {
    $("#modalBackdrop").hidden = true;
    document.body.style.overflow = "";
    $("#modalForm").reset();
    modalKind = "";
    editingId = null;
    if (modalTrigger instanceof HTMLElement) modalTrigger.focus();
    modalTrigger = null;
  }

  function getFormValues(form) {
    return Object.fromEntries(new FormData(form).entries());
  }

  function readImageFile(file, maxDimension = 1000, quality = 0.8) {
    return new Promise(async (resolve, reject) => {
      if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        reject(new Error("Selecione uma imagem JPEG, PNG ou WebP."));
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        reject(new Error("A imagem excede o limite de 15 MB."));
        return;
      }
      try {
        const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
        const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
        const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
        const webp = bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
        const matches = (file.type === "image/jpeg" && jpeg) ||
          (file.type === "image/png" && png) ||
          (file.type === "image/webp" && webp);
        if (!matches) throw new Error("O conteúdo não corresponde ao tipo de imagem informado.");
      } catch (error) {
        reject(error instanceof Error ? error : new Error("Não foi possível validar o arquivo de imagem."));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Não foi possível ler a imagem selecionada."));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error("O arquivo selecionado não pôde ser aberto como imagem."));
        image.onload = () => {
          const ratio = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
          canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
          const context = canvas.getContext("2d");
          if (!context) {
            reject(new Error("Seu navegador não conseguiu processar a imagem."));
            return;
          }
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        image.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = getFormValues(form);
    let collection;
    let record;
    if (modalKind === "pet") {
      const photoFile = form.elements.photo.files[0];
      const galleryFiles = [...form.elements.gallery.files];
      let photo = data.pet.photo;
      let gallery = [...data.pet.gallery];
      try {
        if (photoFile) photo = await readImageFile(photoFile, 1000, 0.78);
        for (const file of galleryFiles) gallery.push(await readImageFile(file, 700, 0.72));
      } catch (error) {
        toast(error.message, true);
        return;
      }
      const { photo: _photo, gallery: _gallery, ...petFields } = values;
      petFields.vetPhone = normalizePhone(petFields.vetPhone);
      petFields.emergencyPhone = normalizePhone(petFields.emergencyPhone);
      if (!isValidPhone(petFields.vetPhone) || !isValidPhone(petFields.emergencyPhone)) {
        toast("Informe um telefone válido com 8 a 15 dígitos.", true);
        return;
      }
      data.pet = { ...data.pet, ...petFields, photo, gallery };
      if (!saveData()) return;
      closeModal();
      renderAll();
      toast("Perfil atualizado com sucesso.");
      return;
    }
    if (modalKind === "vaccine") {
      collection = data.vaccines;
      record = { ...values, id: editingId || newId() };
      if (!record.name || !isISODate(record.date) || !isISODate(record.nextDate) || parseDate(record.date) > parseDate(todayISO())) {
        toast("Informe datas válidas para a vacina.", true);
        return;
      }
      if (parseDate(record.nextDate) < parseDate(record.date)) {
        toast("A próxima dose não pode ser anterior à aplicação.", true);
        return;
      }
    } else if (modalKind === "medication") {
      collection = data.medications;
      record = { ...values, duration: Number(values.duration), id: editingId || newId() };
      if (!record.name || !isISODate(record.date) || parseDate(record.date) > parseDate(todayISO()) || ![30,60,90].includes(record.duration)) {
        toast("Informe uma data e duração válidas.", true);
        return;
      }
      record.nextDate = addDays(record.date, record.duration);
    } else if (modalKind === "weight") {
      collection = data.weights;
      const weightValue = Number(String(values.weight).replace(",", "."));
      if (!Number.isFinite(weightValue) || weightValue <= 0 || weightValue > 500 || !isISODate(values.date) || parseDate(values.date) > parseDate(todayISO())) {
        toast("Informe um peso entre 0,01 kg e 500 kg e uma data válida.", true);
        return;
      }
      record = { ...values, weight: weightValue, id: editingId || newId(), age: calculateAge(data.pet.birthDate, values.date) || "" };
    } else if (modalKind === "record") {
      collection = data.records;
      record = { ...values, id: editingId || newId() };
      if (!record.title || !isISODate(record.date) || parseDate(record.date) > parseDate(todayISO())) {
        toast("Informe um título e uma data válida.", true);
        return;
      }
    } else {
      toast("Não foi possível identificar o tipo de registro.", true);
      return;
    }
    if (editingId) {
      const index = collection.findIndex(item => item.id === editingId);
      if (index >= 0) collection[index] = record;
    } else collection.push(record);
    if (!saveData()) return;
    const savedKind = modalKind;
    closeModal();
    renderAll();
    toast(savedKind === "vaccine" ? "Vacina salva com sucesso." : savedKind === "medication" ? "Medicamento salvo com sucesso." : savedKind === "weight" ? "Pesagem salva com sucesso." : "Registro adicionado ao prontuário.");
  }

  function deleteRecord(collectionName, id) {
    const collection = data[collectionName];
    const item = collection.find(entry => entry.id === id);
    if (!item) return;
    if (!window.confirm(`Excluir "${item.name || item.title || item.weight + " kg"}"? Esta ação não pode ser desfeita.`)) return;
    data[collectionName] = collection.filter(entry => entry.id !== id);
    if (saveData()) {
      renderAll();
      toast("Registro excluído.");
    }
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify({ ...data, exportedAt: new Date().toISOString() }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `petcare-backup-${todayISO()}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast("Backup exportado.");
  }

  async function importBackup(file) {
    if (!file) return;
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("O backup excede o limite de 5 MB.");
      if (!file.name.toLocaleLowerCase("pt-BR").endsWith(".json")) throw new Error("Selecione um arquivo com extensão .json.");
      if (file.type && file.type !== "application/json" && file.type !== "text/json") throw new Error("Tipo de arquivo inválido.");
      const text = await file.text();
      if (text.length > 5 * 1024 * 1024) throw new Error("O backup excede o limite permitido.");
      const parsed = JSON.parse(text);
      const sanitized = validateImportedData(parsed);
      if (!window.confirm("Importar este backup substituirá os dados atuais. Deseja continuar?")) return;
      data = sanitized;
      if (saveData()) {
        renderAll();
        toast("Backup importado com sucesso.");
      }
    } catch (error) {
      console.error("Falha ao importar backup:", error);
      toast(error instanceof SyntaxError ? "O arquivo não é um JSON válido." : error.message, true);
    }
  }

  document.addEventListener("click", event => {
    const target = event.target.closest("button");
    if (!target) return;
    if (target.dataset.tab) {
      changeTab(target.dataset.tab);
      return;
    }
    if (target.dataset.tabLink) {
      changeTab(target.dataset.tabLink);
      return;
    }
    if (target.dataset.action) {
      const action = target.dataset.action;
      if (action === "edit-pet") showModal("pet", "pet");
      if (action === "add-vaccine") showModal("vaccine");
      if (action === "add-medication") showModal("medication");
      if (action === "add-weight") showModal("weight");
      if (action === "add-record") showModal("record");
      if (action === "add-gallery") {
        changeTab("profile");
        showModal("pet", "pet");
        setTimeout(() => $("#field-gallery")?.click(), 100);
      }
      return;
    }
    if (target.id === "quickAddButton") {
      showModal("record");
      return;
    }
    if (target.id === "topAvatar") {
      changeTab("profile");
      return;
    }
    if (target.id === "printButton" || target.id === "profilePrintButton") {
      window.print();
      return;
    }
    if (target.id === "exportButton") {
      exportBackup();
      return;
    }
    if (target.id === "importButton") {
      $("#importFile").click();
      return;
    }
    if (target.dataset.edit) {
      showModal(target.dataset.edit, target.dataset.id);
      return;
    }
    if (target.dataset.delete) {
      const collection = target.dataset.delete;
      deleteRecord(collection, target.dataset.id);
    }
  });

  $("#modalForm").addEventListener("submit", handleFormSubmit);
  $("#modalClose").addEventListener("click", closeModal);
  $("#modalCancel").addEventListener("click", closeModal);
  $("#modalBackdrop").addEventListener("click", event => {
    if (event.target === $("#modalBackdrop")) closeModal();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !$("#modalBackdrop").hidden) {
      closeModal();
      return;
    }
    if (event.key === "Tab" && !$("#modalBackdrop").hidden) {
      const focusable = $$("#modalBackdrop button:not([disabled]), #modalBackdrop input:not([disabled]), #modalBackdrop select:not([disabled]), #modalBackdrop textarea:not([disabled])")
        .filter(element => element.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
  document.addEventListener("input", event => {
    if (event.target.matches("[data-search]")) {
      if (event.target.dataset.search === "vaccines") renderVaccines();
      if (event.target.dataset.search === "medications") renderMedications();
      if (event.target.dataset.search === "records") renderRecords();
    }
  });
  document.addEventListener("change", event => {
    if (event.target.matches("[data-filter]")) {
      if (event.target.dataset.filter === "vaccines") renderVaccines();
      if (event.target.dataset.filter === "medications") renderMedications();
      if (event.target.dataset.filter === "records") renderRecords();
    }
    if (event.target.id === "importFile") {
      importBackup(event.target.files[0]);
      event.target.value = "";
    }
  });

  renderAll();
})();
