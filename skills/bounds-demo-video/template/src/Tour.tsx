import { beat, Beats, beatsSeconds } from "./beats";

// Replace the shot, timing and caption with the action visible in your capture.
const shots = [beat(5, { kind: "phone", phone: { shot: "A1.mp4", from: 0 } }, "Open the search field")];
const search = { seconds: beatsSeconds(shots), Scene: () => <Beats beats={shots} /> };

export const TOUR_SECONDS = search.seconds;
export const Tour = search.Scene;
