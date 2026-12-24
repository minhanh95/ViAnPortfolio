const aboutI18n = {
  vi: {
    pageTitle: "VAN.LAB - Giới thiệu",
    aboutName: "Giám đốc nghệ thuật",
    aboutIntroP1: "Mình là Vian, giám đốc nghệ thuật làm việc trong các lĩnh vực nhận diện thương hiệu, chiến dịch hình ảnh và thiết kế trải nghiệm.",
    aboutIntroP2: "Mình kết hợp tư duy chiến lược với cách kể chuyện bằng hình ảnh để hiểu giá trị của thương hiệu, tìm cách thể hiện phù hợp và xây dựng thế giới hình ảnh xoay quanh những giá trị ấy.",
    featureWorkInLabel: "featured works:",
    featureWorkInItems: [
      {
        text: "It's Nice That",
        href: "https://www.itsnicethat.com/articles/no-one-magazine-publication-project-260625",
      },
      {
        text: "L'Officiel",
        href: "https://www.lofficielvietnam.com/beauty/l-officiel-beauty-choice-awards-2025-ton-vinh-tuyet-tac-lam-dep-ky-nguyen-crystal",
      },
      {
        text: "RGB.vn",
        href: "https://www.facebook.com/watch/?v=1436520963676439&rdid=mWcg8bHbI9H7RZJF",
      },
    ],
    skillsSectionLabel: "Kỹ năng",
    toolsHeading: "Công cụ",
    digitalHeading: "Kỹ năng số",
    analogHeading: "Kỹ năng thủ công",
    langHeading: "Ngôn ngữ",
    clientsSectionLabel: "Khách hàng",
    servicesSectionLabel: "Dịch vụ",
    industrySectionLabel: "Ngành",
    softwareItems: [
      "Adobe Illustrator",
      "Adobe Photoshop",
      "Adobe InDesign",
      "Figma",
      "Blender",
      "Procreate",
      "Slack",
      "Microsoft Office",
    ],
    digitalSkillsItems: [
      "Concept Development",
      "Visual Development & Design",
      "Spatial & Set design",
      "Interface Design",
      "Layout Design",
      "Animation & 2D production",
    ],
    analogSkillsItems: ["Model making", "Set design", "Food styling", "Bookbinding"],
    languagesItems: ["Tiếng Việt: bản ngữ", "Tiếng Anh: thành thạo"],
    clientsListItems: [
      "Vinamilk",
      "Highland",
      "Pizza Hut",
      "KFC",
      "Cheese Coffee",
      "An Miên",
      "Táo Tào",
      "Vesou",
      "Ép Phê",
      "OnePlus",
      "PS",
      "Hazeline",
      "Color Key",
      "Nimai",
      "G.G.G",
      "Downy",
      "No-one Magazine",
      "L'Officiel",
      "Life Center Vietnam",
      "Elink English",
      "Invisible Space Studio",
      "X3D Studio",
      "Refinery Media",
    ],
    servicesItems: [
      "Campaign Collateral",
      "Art Direction",
      "UI Direction",
      "Set Design",
      "Production Design",
      "Food Styling",
    ],
    industryItems: [
      "Thực phẩm & Đồ uống",
      "Làm đẹp",
      "Chăm sóc gia đình",
      "Điện ảnh",
      "Công nghệ",
      "Nghệ thuật & Văn hóa",
      "Thời trang",
    ],
  },
  en: {
    pageTitle: "VAN.LAB - About",
    aboutName: "Art Director",
    aboutIntroP1: "I’m Vian, an Art Director working across brand identity, visual campaigns and experiential design.",
    aboutIntroP2: "My approach connects strategic thinking with visual storytelling — understanding what a brand stands for, finding the right creative expression and building a visual world around it.",
    featureWorkInLabel: "featured works:",
    featureWorkInItems: [
      {
        text: "It's Nice That",
        href: "https://www.itsnicethat.com/articles/no-one-magazine-publication-project-260625",
      },
      {
        text: "L'Officiel",
        href: "https://www.lofficielvietnam.com/beauty/l-officiel-beauty-choice-awards-2025-ton-vinh-tuyet-tac-lam-dep-ky-nguyen-crystal",
      },
      {
        text: "RGB.vn",
        href: "https://www.facebook.com/watch/?v=1436520963676439&rdid=mWcg8bHbI9H7RZJF",
      },
    ],
    skillsSectionLabel: "Skills",
    toolsHeading: "Tool",
    digitalHeading: "Digital Skill",
    analogHeading: "Analog Skill",
    langHeading: "Language",
    clientsSectionLabel: "Clients",
    servicesSectionLabel: "Service",
    industrySectionLabel: "INDUSTRY",
    softwareItems: [
      "Adobe Illustrator",
      "Adobe Photoshop",
      "Adobe InDesign",
      "Figma",
      "Blender",
      "Procreate",
      "Slack",
      "Microsoft Office",
    ],
    digitalSkillsItems: [
      "Concept Development",
      "Visual Development & Design",
      "Spatial & Set design",
      "Interface Design",
      "Layout Design",
      "Animation & 2D production",
    ],
    analogSkillsItems: ["Model making", "Set design", "Food styling", "Bookbinding"],
    languagesItems: ["Vietnamese: native", "English: fluent"],
    clientsListItems: [
      "Vinamilk",
      "Highland",
      "Pizza Hut",
      "KFC",
      "Cheese Coffee",
      "An Miên",
      "Táo Tào",
      "Vesou",
      "Ép Phê",
      "OnePlus",
      "PS",
      "Hazeline",
      "Color Key",
      "Nimai",
      "G.G.G",
      "Downy",
      "No-one Magazine",
      "L'Officiel",
      "Life Center Vietnam",
      "Elink English",
      "Invisible Space Studio",
      "X3D Studio",
      "Refinery Media",
    ],
    servicesItems: [
      "Campaign Collateral",
      "Art Direction",
      "UI Direction",
      "Set Design",
      "Production Design",
      "Food Styling",
    ],
    industryItems: [
      "Food & Beverage",
      "Beauty",
      "Home care",
      "Film",
      "Technology",
      "Art & Culture",
      "Fashion",
    ],
  },
};

function renderAbout(language) {
  const dict = aboutI18n[language];
  const setText = (element, value) => { element.textContent = value; };
  const renderListItems = (element, items) => {
    element.innerHTML = items.map(item => `<li>${item}</li>`).join("");
  };
  setText(document.getElementById("aboutIntroName"), dict.aboutName);
  setText(document.getElementById("aboutIntroP1"), dict.aboutIntroP1);
  setText(document.getElementById("aboutIntroP2"), dict.aboutIntroP2);
  setText(document.getElementById("aboutFeaturedInLabel"), dict.featureWorkInLabel);
  document.getElementById("aboutFeaturedInList").innerHTML = dict.featureWorkInItems
    .map(item => `<li><a href="${item.href}" target="_blank" rel="noopener noreferrer">${item.text}</a></li>`)
    .join("");

  setText(document.getElementById("aboutSkillsSectionLabel"), dict.skillsSectionLabel);
  setText(document.getElementById("aboutToolsHeading"), dict.toolsHeading);
  setText(document.getElementById("aboutDigitalHeading"), dict.digitalHeading);
  setText(document.getElementById("aboutAnalogHeading"), dict.analogHeading);
  setText(document.getElementById("aboutLangHeading"), dict.langHeading);
  setText(document.getElementById("aboutServicesSectionLabel"), dict.servicesSectionLabel);
  setText(document.getElementById("aboutIndustrySectionLabel"), dict.industrySectionLabel);
  setText(document.getElementById("aboutClientsSectionLabel"), dict.clientsSectionLabel);

  renderListItems(document.getElementById("aboutToolsList"), dict.softwareItems);
  renderListItems(document.getElementById("aboutDigitalList"), dict.digitalSkillsItems);
  renderListItems(document.getElementById("aboutAnalogList"), dict.analogSkillsItems);
  renderListItems(document.getElementById("aboutLangList"), dict.languagesItems);
  renderListItems(document.getElementById("aboutServicesList"), dict.servicesItems);
  renderListItems(document.getElementById("aboutIndustryList"), dict.industryItems);
  renderListItems(document.getElementById("aboutStudioBody"), dict.clientsListItems);
}

function syncAboutHeroPhotoToTheme() {
  const photo = document.getElementById("aboutHeroPhoto");
  if (!photo) return;
  const src = getCurrentTheme() === "light" ? photo.dataset.lightSrc : photo.dataset.darkSrc;
  if (photo.getAttribute("src") !== src) photo.src = src;
}
