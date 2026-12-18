window.SHIJIAN_CONFIG = {
  contactEmail: "lucy602233+shijian@gmail.com",
  instagram: "",
  tiktok: "",
  siteUrl: "https://forcorrine-stack.github.io/shijian-stone-atelier/"
};

document.addEventListener("DOMContentLoaded", () => {
  const email = window.SHIJIAN_CONFIG.contactEmail;
  if (!email) return;
  document.querySelectorAll("[data-email-link]").forEach((link) => {
    link.href = "mailto:" + email;
  });
});
