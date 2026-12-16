(() => {
  const COL_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const COLS = ["Before", "Scene", "After"];
  const BEFORE = 0;
  const SCENE = 1;
  const AFTER = 2;

  const KIND = {
    scene: "scene",
    value: "value",
    constrained: "constrained",
    freeform: "freeform",
  };

  const KIND_LABEL = {
    scene: "scene",
    value: "value",
    constrained: "constrained",
    freeform: "freeform",
  };

  const state = {
    sceneName: "Harbor road",
    // Row 0 = scene prose in column B; rows below = world variables in A/C
    variables: [
      { name: "scene", kind: KIND.scene },
      {
        name: "note",
        kind: KIND.constrained,
        options: ["taken", "kept", "left behind"],
      },
      { name: "trust", kind: KIND.value },
      {
        name: "lantern",
        kind: KIND.constrained,
        options: ["lit", "dim", "out", "distant"],
      },
      { name: "path_open", kind: KIND.value },
      { name: "aside", kind: KIND.freeform },
    ],
    cells: [
      ["", "Fog presses the boards. A note waits under the lantern.", ""],
      ["taken", "kept instead of left behind", "kept"],
      ["1", "climbs by one in this beat", "=A3+1"],
      ["lit", "", "lit"],
      ["yes", "opens once the note is taken and trust is high", '=IF(A2="taken",IF(C3>=2,"yes","no"),"no")'],
      [
        "player might pocket the note",
        "keep the fog soft here",
        "if trust climbs, open the inland path",
      ],
    ],
    selected: { row: 0, col: SCENE },
  };

  const grid = document.getElementById("grid");
  const thead = grid.querySelector("thead");
  const tbody = grid.querySelector("tbody");
  const formulaRef = document.getElementById("formula-ref");
  const formulaInput = document.getElementById("formula-input");
  const activeSceneLabel = document.getElementById("active-scene-label");
  const valueCache = new Map();
  let pendingFocus = null;

  function colLetter(index) {
    if (index < 26) return COL_LETTERS[index];
    return COL_LETTERS[Math.floor(index / 26) - 1] + COL_LETTERS[index % 26];
  }

  function addressOf(row, col) {
    return `${colLetter(col)}${row + 1}`;
  }

  function parseAddress(token) {
    const match = /^([A-Z]+)(\d+)$/i.exec(String(token).trim());
    if (!match) return null;
    const letters = match[1].toUpperCase();
    let col = 0;
    for (let i = 0; i < letters.length; i += 1) {
      col = col * 26 + (letters.charCodeAt(i) - 64);
    }
    return { row: Number(match[2]) - 1, col: col - 1 };
  }

  function rowKind(row) {
    return state.variables[row]?.kind || KIND.value;
  }

  function rowOptions(row) {
    const opts = state.variables[row]?.options;
    return Array.isArray(opts) ? opts.filter((o) => String(o).trim() !== "") : [];
  }

  function tokenize(expr) {
    const tokens = [];
    let i = 0;
    while (i < expr.length) {
      const ch = expr[i];
      if (/\s/.test(ch)) {
        i += 1;
        continue;
      }
      const two = expr.slice(i, i + 2);
      if ([">=", "<=", "<>", "==", "!="].includes(two)) {
        tokens.push({ type: two === "==" ? "=" : two });
        i += 2;
        continue;
      }
      if ("+-*/(),=<>".includes(ch)) {
        tokens.push({ type: ch });
        i += 1;
        continue;
      }
      if (ch === '"') {
        let j = i + 1;
        let value = "";
        while (j < expr.length && expr[j] !== '"') {
          value += expr[j];
          j += 1;
        }
        tokens.push({ type: "string", value });
        i = j + 1;
        continue;
      }
      if (/[0-9.]/.test(ch)) {
        let j = i + 1;
        while (j < expr.length && /[0-9.]/.test(expr[j])) j += 1;
        tokens.push({ type: "number", value: Number(expr.slice(i, j)) });
        i = j;
        continue;
      }
      if (/[A-Za-z_]/.test(ch)) {
        let j = i + 1;
        while (j < expr.length && /[A-Za-z0-9_]/.test(expr[j])) j += 1;
        const word = expr.slice(i, j);
        if (/^[A-Z]+\d+$/i.test(word)) {
          tokens.push({ type: "ref", value: word.toUpperCase() });
        } else {
          tokens.push({ type: "name", value: word.toUpperCase() });
        }
        i = j;
        continue;
      }
      throw new Error(`Unexpected "${ch}"`);
    }
    return tokens;
  }

  function evalExpr(expr, getCellValue, stack) {
    const tokens = tokenize(expr);
    let pos = 0;

    function peek() {
      return tokens[pos];
    }

    function take(expected) {
      const token = tokens[pos];
      if (!token) throw new Error("Unexpected end");
      if (expected && token.type !== expected) throw new Error("Bad formula");
      pos += 1;
      return token;
    }

    function parseExpression() {
      return parseCompare();
    }

    function parseCompare() {
      const left = parseAdd();
      const op = peek();
      if (!op || !["=", "<>", "!=", ">", "<", ">=", "<="].includes(op.type)) {
        return left;
      }
      take();
      const right = parseAdd();
      switch (op.type) {
        case "=":
          return left == right;
        case "<>":
        case "!=":
          return left != right;
        case ">":
          return Number(left) > Number(right);
        case "<":
          return Number(left) < Number(right);
        case ">=":
          return Number(left) >= Number(right);
        case "<=":
          return Number(left) <= Number(right);
        default:
          return false;
      }
    }

    function parseAdd() {
      let left = parseMul();
      while (peek() && (peek().type === "+" || peek().type === "-")) {
        const op = take().type;
        const right = parseMul();
        left = op === "+" ? Number(left) + Number(right) : Number(left) - Number(right);
      }
      return left;
    }

    function parseMul() {
      let left = parseUnary();
      while (peek() && (peek().type === "*" || peek().type === "/")) {
        const op = take().type;
        const right = parseUnary();
        left = op === "*" ? Number(left) * Number(right) : Number(left) / Number(right);
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === "-") {
        take();
        return -Number(parseUnary());
      }
      if (peek() && peek().type === "+") {
        take();
        return Number(parseUnary());
      }
      return parsePrimary();
    }

    function parsePrimary() {
      const token = peek();
      if (!token) throw new Error("Unexpected end");
      if (token.type === "number") {
        take();
        return token.value;
      }
      if (token.type === "string") {
        take();
        return token.value;
      }
      if (token.type === "ref") {
        take();
        const addr = parseAddress(token.value);
        if (!addr || addr.row < 0 || addr.col < 0) throw new Error("Bad ref");
        return getCellValue(addr.row, addr.col, stack);
      }
      if (token.type === "name") {
        const name = take().value;
        take("(");
        if (name === "IF") {
          const cond = parseExpression();
          take(",");
          const whenTrue = parseExpression();
          take(",");
          const whenFalse = parseExpression();
          take(")");
          return cond ? whenTrue : whenFalse;
        }
        throw new Error(`Unknown ${name}`);
      }
      if (token.type === "(") {
        take("(");
        const value = parseExpression();
        take(")");
        return value;
      }
      throw new Error("Bad formula");
    }

    const value = parseExpression();
    if (pos < tokens.length) throw new Error("Trailing input");
    return value;
  }

  function evaluate(raw, getCellValue, stack = []) {
    const source = String(raw ?? "").trim();
    if (!source.startsWith("=")) {
      if (source === "") return { value: "", error: null };
      const asNum = Number(source);
      if (Number.isFinite(asNum) && /^-?\d+(\.\d+)?$/.test(source)) {
        return { value: asNum, error: null };
      }
      return { value: source, error: null };
    }
    try {
      return {
        value: evalExpr(source.slice(1).trim(), getCellValue, stack),
        error: null,
      };
    } catch (err) {
      return { value: "#ERR", error: err.message || "Error" };
    }
  }

  function getRaw(row, col) {
    return state.cells[row]?.[col] ?? "";
  }

  function setRaw(row, col, value) {
    if (!state.cells[row]) state.cells[row] = ["", "", ""];
    while (state.cells[row].length < COLS.length) state.cells[row].push("");
    state.cells[row][col] = value;
  }

  function getCellValue(row, col, stack = []) {
    if (row >= state.variables.length || col >= COLS.length) {
      throw new Error("Out of range");
    }
    // Freeform notes never enter the formula graph.
    if (rowKind(row) === KIND.freeform) {
      throw new Error("Notes only");
    }
    const key = `${row}:${col}`;
    if (stack.includes(key)) throw new Error("Cycle");
    if (valueCache.has(key)) return valueCache.get(key);

    const raw = getRaw(row, col);
    // Constrained rows are literal option picks — never formulas.
    if (rowKind(row) === KIND.constrained) {
      const asNum = Number(String(raw).trim());
      const value =
        String(raw).trim() !== "" &&
        Number.isFinite(asNum) &&
        /^-?\d+(\.\d+)?$/.test(String(raw).trim())
          ? asNum
          : String(raw ?? "");
      valueCache.set(key, value);
      return value;
    }

    const result = evaluate(raw, getCellValue, stack.concat(key));
    if (result.error) throw new Error(result.error);
    valueCache.set(key, result.value);
    return result.value;
  }

  function formatValue(value) {
    if (typeof value === "number") {
      if (!Number.isFinite(value)) return "#ERR";
      return Number.isInteger(value)
        ? String(value)
        : String(Math.round(value * 1000) / 1000);
    }
    if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
    return String(value ?? "");
  }

  function computeAll() {
    valueCache.clear();
    const display = [];
    for (let r = 0; r < state.variables.length; r += 1) {
      display[r] = [];
      const kind = rowKind(r);
      for (let c = 0; c < COLS.length; c += 1) {
        const raw = getRaw(r, c);
        if (kind === KIND.freeform) {
          display[r][c] = {
            raw,
            text: String(raw ?? ""),
            formula: false,
            error: false,
            notes: true,
          };
          continue;
        }
        if (kind === KIND.constrained) {
          display[r][c] = {
            raw,
            text: String(raw ?? ""),
            formula: false,
            error: false,
            constrained: true,
          };
          continue;
        }
        try {
          display[r][c] = {
            raw,
            text: formatValue(getCellValue(r, c, [])),
            formula: String(raw).trim().startsWith("="),
            error: false,
          };
        } catch {
          display[r][c] = {
            raw,
            text: "#ERR",
            formula: String(raw).trim().startsWith("="),
            error: true,
          };
        }
      }
    }
    return display;
  }

  function ensureGridShape() {
    while (state.cells.length < state.variables.length) {
      state.cells.push(["", "", ""]);
    }
    state.cells.forEach((row) => {
      while (row.length < COLS.length) row.push("");
      if (row.length > COLS.length) row.length = COLS.length;
    });
    state.variables.forEach((variable) => {
      if (variable.kind === KIND.constrained && !Array.isArray(variable.options)) {
        variable.options = ["yes", "no"];
      }
    });
  }

  function syncFormulaBar() {
    const { row, col } = state.selected;
    const kind = rowKind(row);
    const seam = isSeamCell(row, col);
    formulaRef.textContent = addressOf(row, col);
    formulaInput.readOnly = kind === KIND.constrained && !seam;
    formulaInput.placeholder = seam
      ? "What changed? (before → after)"
      : kind === KIND.freeform
        ? "Author note (never computed)"
        : kind === KIND.constrained
          ? "Pick from the dropdown"
          : "Value or =A1+1";
    if (document.activeElement !== formulaInput) {
      formulaInput.value = getRaw(row, col);
    }
  }

  function syncStanding() {
    activeSceneLabel.textContent = state.sceneName || "this scene";
  }

  function focusSelected() {
    const { row, col } = state.selected;
    const cell = tbody.children[row]?.children[col + 1];
    const input = cell?.querySelector("input, textarea, select");
    input?.focus();
    if (input && input.tagName === "INPUT") input.select();
  }

  function highlightSelection(row, col) {
    tbody.querySelectorAll("td.cell").forEach((td) => td.classList.remove("is-selected"));
    tbody.children[row]?.children[col + 1]?.classList.add("is-selected");
    thead.querySelectorAll("th.phase-head").forEach((th, index) => {
      th.classList.toggle("active-col", index === col);
    });
    tbody.querySelectorAll("tr").forEach((trEl) => {
      [...trEl.querySelectorAll("td.cell")].forEach((tdEl, index) => {
        tdEl.classList.toggle("active-col", index === col);
      });
    });
  }

  function isSceneTextCell(row, col) {
    return col === SCENE && row === 0;
  }

  function isSeamCell(row, col) {
    return col === SCENE && rowKind(row) !== KIND.scene;
  }

  function valuesDiffer(beforeText, afterText) {
    return String(beforeText ?? "") !== String(afterText ?? "");
  }

  function rowHasDiff(display, row) {
    const kind = rowKind(row);
    // Only world-state rows: scene prose and freeform notes are not diffs.
    if (kind !== KIND.value && kind !== KIND.constrained) return false;
    const before = display[row]?.[BEFORE];
    const after = display[row]?.[AFTER];
    if (!before || !after) return false;
    if (before.error || after.error) return false;
    return valuesDiffer(before.text, after.text);
  }

  function parseOptionsText(text) {
    return String(text)
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
  }

  function addVariable(kind) {
    const index = state.variables.length + 1;
    if (kind === KIND.constrained) {
      state.variables.push({
        name: `choice_${index}`,
        kind: KIND.constrained,
        options: ["yes", "no"],
      });
      state.cells.push(["yes", "", "yes"]);
    } else if (kind === KIND.freeform) {
      state.variables.push({
        name: `note_${index}`,
        kind: KIND.freeform,
      });
      state.cells.push(["", "", ""]);
    } else {
      state.variables.push({
        name: `var_${index}`,
        kind: KIND.value,
      });
      state.cells.push(["", "", ""]);
    }
    state.selected = {
      row: state.variables.length - 1,
      col: state.selected.col === SCENE ? BEFORE : state.selected.col,
    };
    render();
    focusSelected();
  }

  function bindCellEditor(input, row, col, useArea) {
    input.addEventListener("mousedown", () => {
      pendingFocus = { row, col };
    });

    input.addEventListener("focus", () => {
      state.selected = { row, col };
      pendingFocus = null;
      if (input.tagName !== "SELECT") {
        input.value = getRaw(row, col);
      }
      syncFormulaBar();
      syncStanding();
      highlightSelection(row, col);
    });

    const commit = (value) => {
      setRaw(row, col, value);
      const next = pendingFocus;
      pendingFocus = null;
      if (next) {
        state.selected = next;
        render();
        queueMicrotask(() => focusSelected());
        return;
      }
      render();
      syncFormulaBar();
    };

    if (input.tagName === "SELECT") {
      input.addEventListener("change", () => {
        setRaw(row, col, input.value);
        state.selected = { row, col };
        render();
        queueMicrotask(() => {
          highlightSelection(row, col);
          syncFormulaBar();
        });
      });
      return;
    }

    input.addEventListener("blur", () => {
      commit(input.value);
    });

    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey && !useArea) {
        event.preventDefault();
        setRaw(row, col, input.value);
        state.selected = {
          row: Math.min(row + 1, state.variables.length - 1),
          col,
        };
        render();
        queueMicrotask(() => focusSelected());
      } else if (event.key === "Escape") {
        input.value = getRaw(row, col);
        input.blur();
      }
    });
  }

  function renderRowLabel(row, variable) {
    const label = document.createElement("td");
    label.className = "row-label kind-" + variable.kind;

    const stack = document.createElement("div");
    stack.className = "row-label-stack";

    const nameInput = document.createElement("input");
    nameInput.className = "row-name";
    nameInput.value = variable.name;
    nameInput.setAttribute("aria-label", `Variable row ${row + 1}`);
    nameInput.addEventListener("change", () => {
      state.variables[row].name = nameInput.value.trim() || `var_${row + 1}`;
    });
    stack.appendChild(nameInput);

    const meta = document.createElement("div");
    meta.className = "row-kind";
    meta.textContent = KIND_LABEL[variable.kind] || variable.kind;
    stack.appendChild(meta);

    if (variable.kind === KIND.constrained) {
      const optionsInput = document.createElement("input");
      optionsInput.className = "row-options";
      optionsInput.value = (variable.options || []).join(", ");
      optionsInput.placeholder = "options, comma-separated";
      optionsInput.setAttribute("aria-label", `${variable.name} options`);
      optionsInput.title = "Author-defined dropdown options";
      optionsInput.addEventListener("change", () => {
        const next = parseOptionsText(optionsInput.value);
        state.variables[row].options = next.length ? next : ["yes", "no"];
        // Keep cell values; orphan picks stay visible until changed.
        render();
      });
      stack.appendChild(optionsInput);
    }

    label.appendChild(stack);
    return label;
  }

  function renderConstrainedSelect(row, col, raw) {
    const select = document.createElement("select");
    select.className = "cell-select";
    select.setAttribute("aria-label", addressOf(row, col));

    const options = rowOptions(row);
    const current = String(raw ?? "");
    const blank = document.createElement("option");
    blank.value = "";
    blank.textContent = "—";
    select.appendChild(blank);

    const seen = new Set();
    options.forEach((opt) => {
      const option = document.createElement("option");
      option.value = opt;
      option.textContent = opt;
      select.appendChild(option);
      seen.add(opt);
    });
    if (current && !seen.has(current)) {
      const orphan = document.createElement("option");
      orphan.value = current;
      orphan.textContent = current;
      select.appendChild(orphan);
    }
    select.value = current;
    bindCellEditor(select, row, col, false);
    return select;
  }

  function render() {
    ensureGridShape();
    const display = computeAll();
    const { row: selRow, col: selCol } = state.selected;

    thead.innerHTML = "";
    const headRow = document.createElement("tr");
    const corner = document.createElement("th");
    corner.className = "corner";
    corner.textContent = "Variable";
    headRow.appendChild(corner);

    COLS.forEach((phase, col) => {
      const th = document.createElement("th");
      th.className =
        "phase-head" +
        (col === selCol ? " active-col" : "") +
        (col === SCENE ? " scene-col" : " state-col");

      const letter = document.createElement("div");
      letter.className = "col-letter";
      letter.textContent = colLetter(col);

      const label = document.createElement("div");
      label.className = "col-phase";
      label.textContent = phase;

      th.appendChild(letter);
      th.appendChild(label);

      if (col === SCENE) {
        const nameInput = document.createElement("input");
        nameInput.className = "scene-name-input";
        nameInput.value = state.sceneName;
        nameInput.setAttribute("aria-label", "Scene name");
        nameInput.placeholder = "Scene name";
        nameInput.addEventListener("change", () => {
          state.sceneName = nameInput.value.trim() || "Untitled scene";
          syncStanding();
        });
        nameInput.addEventListener("focus", () => {
          state.selected = { row: 0, col: SCENE };
          highlightSelection(0, SCENE);
          syncStanding();
        });
        th.appendChild(nameInput);
      }

      headRow.appendChild(th);
    });
    thead.appendChild(headRow);

    tbody.innerHTML = "";
    state.variables.forEach((variable, row) => {
      const tr = document.createElement("tr");
      tr.classList.add("kind-" + variable.kind);
      if (row === 0) tr.classList.add("scene-row");

      tr.appendChild(renderRowLabel(row, variable));

      const differs = rowHasDiff(display, row);
      if (differs) tr.classList.add("has-diff");

      COLS.forEach((_, col) => {
        const cell = display[row][col];
        const seam = isSeamCell(row, col);
        const td = document.createElement("td");
        td.className =
          "cell" +
          (col === SCENE ? " scene-cell" : " state-cell") +
          (col === BEFORE ? " before-cell" : "") +
          (col === AFTER ? " after-cell" : "") +
          (seam ? " seam-cell" : "") +
          (variable.kind === KIND.constrained && !seam
            ? " constrained-cell"
            : "") +
          (variable.kind === KIND.freeform ? " freeform-cell" : "");
        if (col === selCol) td.classList.add("active-col");
        if (row === selRow && col === selCol) td.classList.add("is-selected");
        if (cell.formula) td.classList.add("is-formula");
        if (cell.error) td.classList.add("is-error");
        if (differs && (col === BEFORE || col === AFTER || seam)) {
          td.classList.add("is-diff");
        }

        // Constrained picks apply to before/after state only; the seam answers
        // “what changed?” in plain text.
        if (variable.kind === KIND.constrained && !seam) {
          td.appendChild(renderConstrainedSelect(row, col, cell.raw));
          tr.appendChild(td);
          return;
        }

        const useArea =
          isSceneTextCell(row, col) ||
          variable.kind === KIND.freeform ||
          seam;
        const input = document.createElement(useArea ? "textarea" : "input");
        if (!useArea) {
          input.type = "text";
        } else {
          input.rows = isSceneTextCell(row, col)
            ? 5
            : seam || variable.kind === KIND.freeform
              ? 2
              : 5;
        }
        const focusedHere =
          selRow === row &&
          selCol === col &&
          (document.activeElement === formulaInput ||
            document.activeElement === input);
        input.value =
          focusedHere || useArea || variable.kind === KIND.freeform
            ? getRaw(row, col)
            : cell.text;
        input.setAttribute(
          "aria-label",
          seam ? `${addressOf(row, col)} — what changed?` : addressOf(row, col)
        );
        input.spellcheck = useArea;
        input.autocomplete = "off";
        if (seam) {
          input.placeholder = "What changed?";
        } else if (variable.kind === KIND.freeform) {
          input.placeholder = "Author note";
        }

        bindCellEditor(input, row, col, useArea);
        td.appendChild(input);
        tr.appendChild(td);
      });

      tbody.appendChild(tr);
    });

    syncFormulaBar();
    syncStanding();
  }

  formulaInput.addEventListener("focus", () => {
    formulaInput.value = getRaw(state.selected.row, state.selected.col);
  });

  formulaInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      const { row, col } = state.selected;
      if (rowKind(row) === KIND.constrained && !isSeamCell(row, col)) return;
      setRaw(row, col, formulaInput.value);
      render();
      focusSelected();
    }
  });

  formulaInput.addEventListener("blur", () => {
    const { row, col } = state.selected;
    if (rowKind(row) === KIND.constrained && !isSeamCell(row, col)) {
      syncFormulaBar();
      return;
    }
    setRaw(row, col, formulaInput.value);
    render();
  });

  document.getElementById("add-var").addEventListener("click", () => {
    addVariable(KIND.value);
  });

  document.getElementById("add-constrained").addEventListener("click", () => {
    addVariable(KIND.constrained);
  });

  document.getElementById("add-freeform").addEventListener("click", () => {
    addVariable(KIND.freeform);
  });

  render();
})();
