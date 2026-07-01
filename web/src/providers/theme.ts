const mode = localStorage.getItem("wogger-mode") ?? "dark";
document.documentElement.setAttribute("data-mode", mode);
