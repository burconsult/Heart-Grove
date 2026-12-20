/** One clock for the bells, the returning notes and the actors' reactions.
 * Juniper sings the rising third. Ferrin always plays the last note twice. */
const call = [0, 2];
const reply = [3, 5, 5];
export const answerLead = 1.43;

function phrase(pitches: number[], first: number, rest = 0) {
  return pitches.map((pitch, i) => ({
    pitch, at: first + i * .346 + (i >= call.length ? rest : 0),
  }));
}

export const gateSong: Readonly<Record<string, ReturnType<typeof phrase>>> = {
  quiet: phrase(call, 2.34),
  spark: phrase([5], 1.81),
  free_pollinators: phrase(reply, 2.06),
  answer: phrase([...call, ...reply], .01, .18),
  reunion: phrase(reply, 2.06),
};
