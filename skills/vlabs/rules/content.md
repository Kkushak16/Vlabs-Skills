# Content rules

## Name

`experiment-name.md` holds one line, `## <Name>`. Use the same name in the simulation's `<title>`, in the lab's README table and, in kebab case, as the folder name.

## Aim

One to three sentences, or one sentence and a short list. Name what is measured, on what apparatus, and what is found from it.

## Theory

Number every heading (`## 1. Title`, `### 2.1 Title`); quiz answers refer to these numbers. Cover, in an order that suits the topic:

1. What the experiment is about and why it matters.
2. The principle, with the governing equations. After each equation, define every symbol with its unit.
3. The apparatus: what each part does.
4. What the student should expect to see, with a figure of the expected graph or behaviour.
5. How the result is calculated, with a short worked example whose numbers you have recomputed.
6. Assumptions, limits and sources of error.
7. The reference, if a book or other source was used.

Aim for 700 to 1500 words. Explain a term the first time it appears. Leave out anything the experiment, the quizzes and the simulation never use.

**When the user supplies theory:** keep its meaning and order, correct what is wrong, fill the gaps from research, and report the corrections.

**References.** They go in the last section of `theory.md`, never in a separate file, and there are **one or two at most**. Add them when the theory draws on a book or another published source. Put `[1]` in the text after what was taken from it.

```
## 7. References

1. S. J. Ling, J. Sanny and W. Moebs, *University Physics Volume 2*, OpenStax, 2016, Section 9.4. https://openstax.org/...
```

- Give author, title, publisher, year, chapter or section, and a link or ISBN.
- A book the user supplied comes first. If more sources were read, list the one or two the theory relies on most, and name the others in the hand-over message.
- List only what you have opened and read.
- If sources disagree, say so in the theory and give the range.

**Own words.** The theory must not resemble the same experiment in another lab. Take notes as facts, close the source, and write from the notes. Use a different structure, a different worked example and your own figures. The checker fails the theory if more than 3% of its eight-word phrases occur in the other text, but passing that number is not enough: a paragraph-by-paragraph paraphrase is still a copy.

## Notation

The Virtual Labs build has LaTeX switched off by default (`"LaTeXinMD": false`), so `$V_{oc}$` reaches students as raw symbols. Write notation that reads correctly without it:

| Meaning | Write | Result | Not |
|---|---|---|---|
| Formula | `H₂O`, `SO₄²⁻` | H₂O, SO₄²⁻ | `H2O`, `$H_2O$` |
| Subscript | `V<sub>oc</sub>` | V<sub>oc</sub> | `V_oc` |
| Superscript | `x<sup>2</sup>`, `10⁻³` | x<sup>2</sup>, 10⁻³ | `x^2`, `10^-3` |
| Greek and signs | `η`, `ΔG`, `Ω`, `×`, `≈`, `→` | η, ΔG, Ω, ×, ≈, → | `\eta`, `x`, `->` |
| Equation | `**P = V × I**` on its own line | **P = V × I** | a code block |
| Fraction | `R = (V₂ − V₁) / (I₂ − I₁)` | R = (V₂ − V₁) / (I₂ − I₁) | `\frac{}{}` |

- Unicode has no subscript for most letters. Use `<sub>` for words and capitals.
- An equation too complex for one line goes in as an SVG figure whose alt text states it.
- Put a space between number and unit: `0.50 A`, `25 °C`.
- Use one symbol for one quantity across theory, procedure, quizzes and simulation.
- If the lab's `experiment-descriptor.json` sets `LaTeXinMD` to true, LaTeX is allowed; run the checker with `--latex`. Never put LaTeX inside a code fence.
- Save files as UTF-8 and read them back once. `â‚‚` or `Î·` means the encoding broke.

## Procedure

Numbered steps, one action each, starting with a verb. Give the settings and ranges to use. Order: apparatus and safety, connections, taking readings, calculation, shutdown. Include the empty observation table. The simulation must allow these steps with these control names, so correct one when you change the other.

## Images

- `images/` holds the pictures shown in the theory and procedure, and nothing else. Every file in it is linked from the text.
- Prefer the user's images. Otherwise draw SVG on a white background with labels of at least 14 px at display size.
- `![What the figure shows](images/circuit-diagram.svg)`, then `*Figure 1. Caption.*` on the next paragraph, and mention the figure in the text.
- Say "schematic" in the caption when a curve is not measured data.
- A downloaded image needs a licence that allows reuse. Save it locally and credit the author, source and licence in the caption. Never hotlink.
- Labels must match the theory's symbols, and must not overlap lines.
- Trace every figure once against the theory: polarity, direction of current, flow and force, which axis is which, and the sign of each slope. A wrong + or − is easy to draw and hard to notice.

## Quizzes

```json
{
  "version": 2.0,
  "questions": [
    {
      "question": "How is an ammeter connected in this experiment?",
      "answers": { "a": "In series with the resistor", "b": "In parallel with the resistor", "c": "Across the supply", "d": "In parallel with the voltmeter" },
      "explanations": {
        "a": "Correct. The same current then flows through both. (Theory, Section 3)",
        "b": "Incorrect. Its low resistance would bypass the resistor.",
        "c": "Incorrect. That would short the supply.",
        "d": "Incorrect. It would not carry the resistor's current."
      },
      "correctAnswer": "a",
      "difficulty": "beginner"
    }
  ]
}
```

- Ten questions in each file unless the user asks for another number; never fewer than five.
- **Pretest:** the concepts a student needs before starting. **Posttest:** using them, that is, reading graphs, calculating, predicting, finding faults. No question appears in both.
- Both must be answerable from `theory.md` alone. The section number in the correct explanation proves it.
- Exactly one answer is right. Wrong answers are real misconceptions of similar length, and each explanation says why it is wrong.
- Spread the correct letters over a to d, and mix `beginner`, `intermediate` and `advanced`.
- Recalculate every numerical answer.
