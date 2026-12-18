let customMap = {
  enabled: false,
  walls: Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(false)),
  tileColors: Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null)),
  tool: "build",
  isPainting: false
};

function openMapEditor() {
  document.getElementById("menu-screen").style.display = "none";
  document.getElementById("editor-screen").style.display = "grid";
  setEditorStatus("");
  renderEditorGrid();
}

function closeMapEditor() {
  document.getElementById("editor-screen").style.display = "none";
  document.getElementById("menu-screen").style.display = "block";
}

function setEditorStatus(msg, isError = false) {
  const el = document.getElementById("editor-status-msg");
  if (el) {
    el.style.color = isError ? "var(--accent-red)" : "var(--accent-green)";
    el.textContent = msg;
  }
}

function setEditorTool(tool) {
  customMap.tool = tool;
  document.querySelectorAll(".tool-btn").forEach(b => b.classList.remove("active"));
  document.getElementById(`tool-${tool}`)?.classList.add("active");
}

function updateBoardTheme() {
  document.documentElement.style.setProperty("--tile-light", document.getElementById("theme-light-color").value);
  document.documentElement.style.setProperty("--tile-dark", document.getElementById("theme-dark-color").value);
  document.documentElement.style.setProperty("--tile-wall", document.getElementById("theme-wall-color").value);
}

function resetBoardTheme() {
  document.getElementById("theme-light-color").value = "#364152";
  document.getElementById("theme-dark-color").value = "#262f3d";
  document.getElementById("theme-wall-color").value = "#0b0d11";
  updateBoardTheme();
  setEditorStatus("Board & wall colors reset.");
}

function applyEditorTool(r, c) {
  if (customMap.tool === "build") {
    customMap.walls[r][c] = true;
  } else if (customMap.tool === "destroy") {
    customMap.walls[r][c] = false;
    customMap.tileColors[r][c] = null;
  } else if (customMap.tool === "paint") {
    customMap.tileColors[r][c] = document.getElementById("brush-tile-color").value;
  }
  renderEditorGrid();
}

function editorClearAll() {
  customMap.walls = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(false));
  customMap.tileColors = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
  renderEditorGrid();
  setEditorStatus("Map cleared.");
}

function editorRandomize() {
  customMap.walls = buildRandomWallsMatrix();
  customMap.tileColors = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
  renderEditorGrid();
  setEditorStatus("Generated random layout.");
}

function buildMapPayloadObject() {
  return {
    format: "CSHessMap",
    version: 1,
    size: BOARD_SIZE,
    theme: {
      light: document.getElementById("theme-light-color").value,
      dark: document.getElementById("theme-dark-color").value,
      wall: document.getElementById("theme-wall-color").value
    },
    walls: customMap.walls,
    tileColors: customMap.tileColors
  };
}

function applyImportedMapObject(data) {
  if (
    !data ||
    !Array.isArray(data.walls) ||
    data.walls.length !== BOARD_SIZE ||
    !Array.isArray(data.tileColors) ||
    data.tileColors.length !== BOARD_SIZE
  ) {
    throw new Error("Invalid map");
  }
  customMap.walls = data.walls.map(row =>
    Array.from({ length: BOARD_SIZE }, (_, c) => Boolean(row && row[c]))
  );
  customMap.tileColors = data.tileColors.map(row =>
    Array.from({ length: BOARD_SIZE }, (_, c) => (row && typeof row[c] === "string" ? row[c] : null))
  );
  if (data.theme) {
    if (data.theme.light) document.getElementById("theme-light-color").value = data.theme.light;
    if (data.theme.dark) document.getElementById("theme-dark-color").value = data.theme.dark;
    if (data.theme.wall) document.getElementById("theme-wall-color").value = data.theme.wall;
    updateBoardTheme();
  }
  renderEditorGrid();
}

function exportMapJsonFile() {
  const jsonStr = JSON.stringify(buildMapPayloadObject(), null, 2);
  document.getElementById("map-json-box").value = jsonStr;
  try {
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cshess-custom-map.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setEditorStatus("Exported cshess-custom-map.json!");
  } catch (e) {
    setEditorStatus("JSON placed in box below.");
  }
}

function triggerImportJsonFile() {
  const i = document.getElementById("json-file-input");
  i.value = "";
  i.click();
}

function handleImportJsonFile(ev) {
  const file = ev.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const parsed = JSON.parse(String(e.target.result || ""));
      applyImportedMapObject(parsed);
      document.getElementById("map-json-box").value = JSON.stringify(parsed);
      setEditorStatus(`Imported "${file.name}"!`);
    } catch (err) {
      setEditorStatus("Invalid JSON file.", true);
    }
  };
  reader.readAsText(file);
}

function copyMapJsonCode() {
  const box = document.getElementById("map-json-box");
  box.value = JSON.stringify(buildMapPayloadObject());
  box.select();
  box.setSelectionRange(0, box.value.length);
  try {
    document.execCommand("copy");
    setEditorStatus("Copied JSON code!");
  } catch (e) {
    setEditorStatus("Select & copy box text.");
  }
}

function loadMapFromJsonBox() {
  const raw = document.getElementById("map-json-box").value.trim();
  if (!raw) return setEditorStatus("Paste JSON first.", true);
  try {
    applyImportedMapObject(JSON.parse(raw));
    setEditorStatus("Loaded map from JSON!");
  } catch (e) {
    setEditorStatus("Invalid JSON format.", true);
  }
}

function saveCustomMap() {
  for (let c = 3; c <= 8; c++) {
    customMap.walls[0][c] = false;
    customMap.walls[BOARD_SIZE - 1][c] = false;
  }
  customMap.enabled = true;
  document.getElementById("map-source-status").innerHTML = `Active Arena: <strong style="color:var(--accent-green);">Custom Map Loaded</strong>`;
  document.getElementById("btn-clear-custom-map").style.display = "inline-block";
  closeMapEditor();
}

function disableCustomMap() {
  customMap.enabled = false;
  document.getElementById("map-source-status").textContent = "Active Arena: Randomized Tactical Maps";
  document.getElementById("btn-clear-custom-map").style.display = "none";
}

function renderEditorGrid() {
  const grid = document.getElementById("editor-grid");
  if (!grid) return;
  grid.innerHTML = "";
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const cell = document.createElement("div");
      cell.className = `cell ${(r + c) % 2 === 0 ? "light" : "dark"}`;
      if (customMap.walls[r][c]) {
        cell.classList.add("wall");
        if (customMap.tileColors[r][c]) cell.style.backgroundColor = customMap.tileColors[r][c];
      } else {
        if (customMap.tileColors[r][c]) cell.style.backgroundColor = customMap.tileColors[r][c];
        if (r >= BOARD_SIZE - 2) cell.classList.add("spawn-zone");
        if (r <= 1) cell.classList.add("bot-spawn-zone");
      }
      cell.onmousedown = () => {
        customMap.isPainting = true;
        applyEditorTool(r, c);
      };
      cell.onmouseenter = () => {
        if (customMap.isPainting) applyEditorTool(r, c);
      };
      grid.appendChild(cell);
    }
  }
}

window.addEventListener("mouseup", () => {
  customMap.isPainting = false;
});
