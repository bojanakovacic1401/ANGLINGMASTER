try {
  if (localStorage.getItem("anglingmaster-theme") === "light") {
    document.documentElement.classList.remove("dark");
    document.documentElement.style.colorScheme = "light";
  }
} catch {}
