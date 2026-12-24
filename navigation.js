// Common contact card for Feature, Index and About.
(() => {
  const trigger = document.getElementById("navContact");
  const card = document.createElement("dialog");
  card.id = "contactCard";
  card.setAttribute("aria-labelledby", "contactTitle");
  card.setAttribute("data-lenis-prevent", "");
  card.innerHTML = `
    <div class="contact-content">
      <div class="contact-row">
        <strong id="contactTitle"></strong>
        <button type="button" autofocus></button>
      </div>
      <div class="brand-logo">VAN<span>.</span>LAB</div>
      <div class="contact-roles">
        <span>Art Director</span> · <span>Designer</span> · <span>Set Design</span>
      </div>
      <div class="contact-row">
        <a href="https://www.linkedin.com/in/vian-nguyen-3695b2195/" target="_blank" rel="noopener noreferrer">LinkedIn</a>
        <a href="https://zalo.me/0941017048" target="_blank" rel="noopener noreferrer">Zalo</a>
      </div>
      <div class="contact-row">
        <a href="tel:+84941017048">Phone</a>
        <a href="mailto:ngv.vian@gmail.com">Email</a>
      </div>
      <div class="contact-row">
        <a href="https://www.instagram.com/v.anlab/" target="_blank" rel="noopener noreferrer">Instagram</a>
        <span aria-disabled="true">Facebook</span>
      </div>
    </div>`;
  document.body.append(card);
  const close = card.querySelector("button");
  let pausedScroll;

  trigger.addEventListener("click", () => {
    const vi = document.documentElement.lang === "vi";
    card.querySelector("strong").textContent = vi ? "Cùng kết nối" : "Let’s cross paths";
    card.querySelector('[href^="tel:"]').textContent = vi ? "Điện thoại" : "Phone";
    card.querySelector("[aria-disabled]").title = vi ? "Sắp cập nhật" : "Coming soon";
    close.textContent = vi ? "Đóng X" : "Close X";
    pausedScroll = window.__vanlabLenis;
    pausedScroll?.stop();
    card.showModal();
  });
  close.addEventListener("click", () => card.close());
  card.addEventListener("click", event => {
    if (event.target === card) card.close();
  });
  card.addEventListener("close", () => {
    if (!card.open) pausedScroll?.start();
  });
})();
