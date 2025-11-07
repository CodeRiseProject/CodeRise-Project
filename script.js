// ========== Helpers ==========
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function setStatus(msg, type = "info") {
  const el = $("#formMessage");
  if (!el) return;
  el.textContent = msg || "";
  el.style.color =
    type === "success" ? "#0f5132" :
    type === "error"   ? "#b42318" :
                         "#9aa0a6"; // info/neutral
  el.setAttribute("aria-live", "polite");
}

function clearStatus() {
  const el = $("#formMessage");
  if (!el) return;
  el.textContent = "";
  el.style.color = "";
}

// ========== Mobile Nav ==========
const navToggle = $("#navToggle");
const navLinks  = $("#navLinks");
if (navToggle && navLinks) {
  navToggle.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("show");
    navToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
  });
}

// ========== Smooth Scroll ==========
$$('a[href^="#"]').forEach(link => {
  link.addEventListener("click", e => {
    const target = $(link.getAttribute("href"));
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: "smooth" });
    if (navLinks?.classList.contains("show")) {
      navLinks.classList.remove("show");
      navToggle?.setAttribute("aria-expanded", "false");
    }
  });
});

// ========== Elements ==========
const form            = $("#contactForm") || $("form.contact-form");
const photosInput     = $("#photos");
const siteTypeSelect  = $("#siteTypeSelect") || $("#type"); // δέχεται και #type
const siteTypeHidden  = $("#siteTypeHidden");               // προαιρετικό
const siteTypeOther   = $("#siteTypeOther");
const siteTypeDetails = $("#siteTypeOtherDetails");

let submitting = false;

// ========== "Τύπος ιστοσελίδας" (συμβατότητα με παλιό DOM) ==========
function syncTypeValue() {
  // Αν υπάρχει hidden, συγχρονίζουμε την τιμή
  if (siteTypeHidden) {
    const val = siteTypeSelect?.value || "";
    if (val === "other" || val === "Άλλο") {
      if (siteTypeOther)  { siteTypeOther.style.display = "block"; siteTypeOther.required = true; }
      if (siteTypeDetails){ siteTypeDetails.style.display = "block"; }
      siteTypeHidden.value = (siteTypeOther?.value?.trim()) || "Άλλο";
    } else if (val) {
      if (siteTypeOther)  { siteTypeOther.style.display = "none"; siteTypeOther.required = false; siteTypeOther.value = ""; }
      if (siteTypeDetails){ siteTypeDetails.style.display = "none"; siteTypeDetails.value = ""; }
      siteTypeHidden.value = val;
    } else {
      if (siteTypeOther)  { siteTypeOther.style.display = "none"; siteTypeOther.required = false; siteTypeOther.value = ""; }
      if (siteTypeDetails){ siteTypeDetails.style.display = "none"; siteTypeDetails.value = ""; }
      siteTypeHidden.value = "";
    }
  } else {
    // Χωρίς hidden: απλώς δείχνουμε/κρύβουμε τα πεδία "Άλλο"
    const val = siteTypeSelect?.value || "";
    const isOther = (val === "other" || val === "Άλλο");
    if (siteTypeOther)  { siteTypeOther.style.display = isOther ? "block" : "none"; siteTypeOther.required = !!isOther; if (!isOther) siteTypeOther.value = ""; }
    if (siteTypeDetails){ siteTypeDetails.style.display = isOther ? "block" : "none"; if (!isOther) siteTypeDetails.value = ""; }
  }
}
siteTypeSelect?.addEventListener("change", syncTypeValue);
siteTypeOther?.addEventListener("input", () => { if (siteTypeHidden) siteTypeHidden.value = siteTypeOther.value.trim() || "Άλλο"; });

// ========== Validation Αρχείων ==========
function validatePhotos() {
  if (!photosInput || !photosInput.files) return true;
  const files   = Array.from(photosInput.files);
  const maxFiles = 6;
  const maxSize  = 5 * 1024 * 1024; // ≤5MB (ασφαλές για FormSubmit)
  const allowed  = ["image/jpeg", "image/png", "image/webp", ""]; // μερικοί browsers δίνουν κενό type

  if (files.length > maxFiles) {
    setStatus(`Μπορείς να ανεβάσεις έως ${maxFiles} φωτογραφίες.`, "error");
    return false;
  }
  for (const f of files) {
    if (!allowed.includes(f.type)) {
      setStatus("Επιτρέπονται μόνο JPG, PNG ή WebP.", "error");
      return false;
    }
    if (f.size > maxSize) {
      setStatus(`Το αρχείο ${f.name} ξεπερνά τα 5MB.`, "error");
      return false;
    }
  }
  clearStatus();
  return true;
}

// ========== Βοηθητικό: μετατρέπει action -> /ajax/... για FormSubmit ==========
function toAjaxEndpoint(actionUrl) {
  try {
    const url = new URL(actionUrl, location.href);
    if (!url.hostname.includes("formsubmit.co")) return actionUrl;
    if (!url.pathname.startsWith("/ajax/")) {
      url.pathname = "/ajax" + (url.pathname.startsWith("/") ? url.pathname : `/${url.pathname}`);
    }
    return url.toString();
  } catch {
    return actionUrl;
  }
}

// ========== Υποβολή με AJAX προς FormSubmit (με συνημμένα) ==========
async function submitViaAjax(e) {
  if (!form) return;
  e.preventDefault();

  if (submitting) return;        // anti-double submit
  if (!validatePhotos()) return; // έλεγχος αρχείων

  syncTypeValue();               // συγχρονισμός πριν φτιαχτεί το FormData

  submitting = true;
  setStatus("⏳ Στέλνεται…", "info");

  try {
    const fd = new FormData(form);

    // Βεβαιωνόμαστε ότι τα αρχεία στέλνονται ως "attachment" (όχι attachments[])
    if (photosInput && photosInput.files?.length) {
      fd.delete("attachment"); // καθάρισε τυχόν προηγούμενη καταχώρηση
      for (const file of photosInput.files) {
        fd.append("attachment", file, file.name); // μπορείς να στείλεις πολλά "attachment"
      }
    }

    const res = await fetch(toAjaxEndpoint(form.action), {
      method: "POST",
      body: fd
      // ΠΡΟΣΟΧΗ: δεν ορίζουμε headers (το browser βάζει boundary για multipart)
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    form.reset();
    // κρύψε πεδία "Άλλο"
    if (siteTypeOther)  { siteTypeOther.style.display = "none"; siteTypeOther.required = false; siteTypeOther.value = ""; }
    if (siteTypeDetails){ siteTypeDetails.style.display = "none"; siteTypeDetails.value = ""; }
    if (siteTypeHidden) siteTypeHidden.value = "";

    setStatus("✅ Στείλατε επιτυχώς το order σας!", "success");
  } catch (err) {
    setStatus("⚠️ Κάτι πήγε στραβά. Δοκιμάστε ξανά.", "error");
  } finally {
    submitting = false;
  }
}

// ========== Bindings ==========
document.addEventListener("DOMContentLoaded", () => {
  syncTypeValue();
  if (form) {
    form.addEventListener("submit", submitViaAjax);
    form.addEventListener("input", clearStatus);
  }
});