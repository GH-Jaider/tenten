/**
 * maru the frog reading between two piles of books, perched on a third.
 * The idea of scenes/libros (blink, glasses slip, book lifted, pages turn),
 * fitted to maru: his eyes are drawings of the one part, so the reading
 * glance is a change of drawing (pupils left, middle, right) and they follow
 * each page as it turns; round gold glasses sit on his eye bumps; he holds
 * the book in front of his belly with both hands; he licks his lips before
 * the second page, and when the glasses slip he hops to bounce them back up.
 * No background at all. Compare against docs/refs/clawd-libros.png.
 */
import { scene, type Cast } from "tenten";
import cast from "./cast.json" with { type: "json" };

export default scene({ width: 198, height: 90, loop: 6, fps: 25, bg: "#1a1919", cast: cast as unknown as Cast });
