(() => {
  const contact = document.getElementById("navContact");
  const sheet = document.createElement("dialog");
  sheet.className = "contact-sheet";
  sheet.setAttribute("aria-labelledby", "contactTitle");
  sheet.innerHTML = `
    <button type="button" autofocus>×</button>
    <h2 id="contactTitle"></h2>
    <a href="mailto:ngv.vian@gmail.com">ngv.vian@gmail.com</a>
    <a href="tel:+84941017048">+84 941 017 048</a>
    <a href="https://www.instagram.com/v.anlab/" target="_blank" rel="noopener noreferrer">Instagram</a>
    <a href="https://www.linkedin.com/in/vian-nguyen-3695b2195/" target="_blank" rel="noopener noreferrer">LinkedIn</a>`;
  document.body.append(sheet);
  const close = sheet.querySelector("button");
  close.onclick = () => sheet.close();
  sheet.addEventListener("click", event => {
    if (event.target !== sheet) return;
    const rect = sheet.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) sheet.close();
  });
  contact.addEventListener("click", event => {
    if (!sheet.showModal || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    const vi = document.documentElement.lang === "vi";
    sheet.querySelector("h2").textContent = vi ? "Liên hệ" : "Let’s talk";
    close.setAttribute("aria-label", vi ? "Đóng" : "Close");
    sheet.showModal();
  });
})();
