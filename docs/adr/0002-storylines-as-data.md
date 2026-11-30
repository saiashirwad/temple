# Storylines are data read by one generic transition

A Storyline is authored data in `src/content/`: its states, the Facts that move it between them, conditions, and the lines or Commands each state emits. One small transition function in the Model interprets every Storyline. Adding a Storyline or character then means adding a data file, and the core update stays the same size. This follows Valve's rule-based dynamic dialog (facts plus rules) and ink (story state as a small blob), and it replaces hand-written story code such as `src/sim/story.ts`.

The syntax of the Storyline format is not settled. It will build on the DSL examples the owner provides.
