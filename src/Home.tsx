import {
  Camera,
  Images,
  Pencil,
  ShieldCheck,
  Trash2,
  ArrowRight,
} from "lucide-react";
import Photo from "./Photo";
import { when, type Drafts } from "./drafts";

export default function Home({
  count,
  setCount,
  shoot,
  pick,
  session,
  disabled,
  error,
  drafts,
  openDraft,
}: {
  count: number;
  setCount: (count: number) => void;
  shoot: () => void;
  pick: () => void;
  /** Photos that are open now, or a session that the app saved. */
  session?: {
    photos: HTMLCanvasElement[];
    resume: () => void;
    remove: () => void;
  };
  disabled: boolean;
  error: string;
  drafts: Drafts;
  openDraft: (draft: Drafts["drafts"][number]) => void;
}) {
  return (
    <div className="home">
      <h1 className="logo">Snapbooth</h1>
      {session && (
        <section className="continue" aria-label="Your last strip">
          <div className="mini-strip" aria-hidden="true">
            {session.photos.length ? (
              session.photos.map((photo, i) => (
                <span key={i}>
                  <Photo shot={photo} />
                </span>
              ))
            ) : (
              <img src="./camera.svg" alt="" />
            )}
          </div>
          <div>
            <h2>Continue your last strip?</h2>
            <div className="row">
              <button
                className="outlined"
                disabled={disabled}
                onClick={session.resume}
              >
                Continue <ArrowRight />
              </button>
              <button
                className="icon"
                aria-label="Delete last strip"
                title="Delete last strip"
                disabled={disabled}
                onClick={session.remove}
              >
                <Trash2 />
              </button>
            </div>
          </div>
        </section>
      )}
      <section className="start" aria-label="New strip">
        <img className="art" src="./camera.svg" alt="" />
        <fieldset className="counts" disabled={disabled}>
          <legend>How many photos?</legend>
          {[3, 4].map((n) => (
            <button
              key={n}
              aria-label={`${n} photos`}
              aria-pressed={n === count}
              onClick={() => setCount(n)}
            >
              <span className="frames" aria-hidden="true">
                {Array.from({ length: n }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
              {n}
            </button>
          ))}
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <button className="primary big" disabled={disabled} onClick={shoot}>
          <Camera /> Take photos
        </button>
        <button className="outlined big" disabled={disabled} onClick={pick}>
          <Images /> Choose from gallery
        </button>
      </section>
      {drafts.drafts.length > 0 && (
        <section aria-label="Saved drafts">
          <h2>Drafts</h2>
          <ul className="drafts">
            {drafts.drafts.map((draft) => (
              <li key={draft.id}>
                <button
                  className="open-draft"
                  disabled={disabled}
                  aria-label={`Open ${draft.name}`}
                  onClick={() => openDraft(draft)}
                >
                  {draft.thumb ? <img src={draft.thumb} alt="" /> : <span />}
                  <strong>{draft.name}</strong>
                  <small>
                    {draft.savedAt ? when(draft.savedAt) : "Older version"}
                  </small>
                </button>
                <div>
                  <button
                    className="icon"
                    disabled={disabled}
                    aria-label={`Rename ${draft.name}`}
                    title="Rename"
                    onClick={() => drafts.rename(draft)}
                  >
                    <Pencil />
                  </button>
                  <button
                    className="icon"
                    disabled={disabled}
                    aria-label={`Delete ${draft.name}`}
                    title="Delete"
                    onClick={() => drafts.remove(draft)}
                  >
                    <Trash2 />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <footer>
        <ShieldCheck size={17} />
        Your photos stay on this device · v{__VERSION__}
      </footer>
    </div>
  );
}
