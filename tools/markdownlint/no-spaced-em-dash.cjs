module.exports = {
  names: ["no-spaced-em-dash"],
  description: "Spaced em dash; use a closed em dash (word—word) or a colon",
  tags: ["punctuation"],
  parser: "none",
  function: function rule(params, onError) {
    let inFence = false;
    params.lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (/^(```|~~~)/.test(trimmed)) {
        inFence = !inFence;
        return;
      }
      if (inFence) {
        return;
      }
      const codeRanges = [];
      const span = /`[^`]*`/g;
      let m;
      while ((m = span.exec(line)) !== null) {
        codeRanges.push([m.index, m.index + m[0].length]);
      }
      const insideCode = (pos) => codeRanges.some(([a, b]) => pos >= a && pos < b);
      const isSpace = (ch) => ch === " " || ch === "\t";
      for (let i = 0; i < line.length; i++) {
        if (line[i] !== "—" || insideCode(i)) {
          continue;
        }
        if (isSpace(line[i - 1]) || isSpace(line[i + 1])) {
          onError({
            lineNumber: idx + 1,
            detail: "Use a closed em dash (word—word) or a colon, not a spaced em dash",
            context: trimmed.slice(0, 50)
          });
          break;
        }
      }
    });
  }
};
