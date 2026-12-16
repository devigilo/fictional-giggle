(() => {
  const COL_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const COLS = ["Before", "Scene", "After"];
  const BEFORE = 0;
  const SCENE = 1;
  const AFTER = 2;

  const state = {
    sceneName: "Harbor road",
    // Row 0 = scene prose in column B; rows below = world variables in A/C
    variables: ["scene", "note", "trust", "lantern", "path_open"],
    cells: [
      ["", "Fog presses the boards. A note waits under the lantern.", ""],
      ["taken", "", "kept"],
      ["1", "", "=A3+1"],
      ["lit", "", "lit"],
      ["yes", "", '=IF(C3>=2,"yes","no")'],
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
    const key = `${row}:${col}`;
    if (stack.includes(key)) throw new Error("Cycle");
    if (valueCache.has(key)) return valueCache.get(key);

    const result = evaluate(getRaw(row, col), getCellValue, stack.concat(key));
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
      for (let c = 0; c < COLS.length; c += 1) {
        const raw = getRaw(r, c);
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
  }

  function syncFormulaBar() {
    const { row, col } = state.selected;
    formulaRef.textContent = addressOf(row, col);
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
    const input = cell?.querySelector("input, textarea");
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
      if (row === 0) tr.classList.add("scene-row");

      const label = document.createElement("td");
      label.className = "row-label";
      const labelInput = document.createElement("input");
      labelInput.value = variable;
      labelInput.setAttribute("aria-label", `Variable row ${row + 1}`);
      labelInput.addEventListener("change", () => {
        state.variables[row] = labelInput.value.trim() || `var_${row + 1}`;
      });
      label.appendChild(labelInput);
      tr.appendChild(label);

      COLS.forEach((_, col) => {
        const cell = display[row][col];
        const td = document.createElement("td");
        td.className =
          "cell" +
          (col === SCENE ? " scene-cell" : " state-cell") +
          (col === BEFORE ? " before-cell" : "") +
          (col === AFTER ? " after-cell" : "");
        if (col === selCol) td.classList.add("active-col");
        if (row === selRow && col === selCol) td.classList.add("is-selected");
        if (cell.formula) td.classList.add("is-formula");
        if (cell.error) td.classList.add("is-error");

        const useArea = isSceneTextCell(row, col);
        const input = document.createElement(useArea ? "textarea" : "input");
        if (!useArea) {
          input.type = "text";
        } else {
          input.rows = 5;
        }
        const focusedHere =
          selRow === row &&
          selCol === col &&
          (document.activeElement === formulaInput ||
            document.activeElement === input);
        input.value = focusedHere || useArea ? getRaw(row, col) : cell.text;
        input.setAttribute("aria-label", addressOf(row, col));
        input.spellcheck = useArea;
        input.autocomplete = "off";

        input.addEventListener("mousedown", () => {
          pendingFocus = { row, col };
        });

        input.addEventListener("focus", () => {
          state.selected = { row, col };
          pendingFocus = null;
          input.value = getRaw(row, col);
          syncFormulaBar();
          syncStanding();
          highlightSelection(row, col);
        });

        input.addEventListener("blur", () => {
          setRaw(row, col, input.value);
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
      setRaw(state.selected.row, state.selected.col, formulaInput.value);
      render();
      focusSelected();
    }
  });

  formulaInput.addEventListener("blur", () => {
    setRaw(state.selected.row, state.selected.col, formulaInput.value);
    render();
  });

  document.getElementById("add-var").addEventListener("click", () => {
    state.variables.push(`var_${state.variables.length + 1}`);
    state.cells.push(["", "", ""]);
    state.selected = {
      row: state.variables.length - 1,
      col: state.selected.col === SCENE ? BEFORE : state.selected.col,
    };
    render();
    focusSelected();
  });

  render();
})();
