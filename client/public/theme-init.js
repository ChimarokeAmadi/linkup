// Runs before React: applies the light/dark theme saved by ThemeToggle, so the page never flashes.
try {
  var saved = localStorage.getItem('linkup-theme');
  if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
} catch (e) {
  // storage blocked: the device setting is used
}
