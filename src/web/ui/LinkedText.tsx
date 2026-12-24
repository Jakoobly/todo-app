const address = /(https?:\/\/[^\s<>"]+)/;
/** Punctuation right after an address usually belongs to the sentence. */
const trailing = /[.,;:!?)\]}'’“”]+$/;

/** Shows text exactly as written, but makes web addresses clickable. */
export function LinkedText({ text }: { text: string }) {
  return text.split(address).map((part, index) => {
    // Every second part is a match of the expression above.
    if (index % 2 === 0) return part;
    const rest = trailing.exec(part)?.[0] ?? '';
    const url = part.slice(0, part.length - rest.length);
    return (
      // oxlint-disable-next-line react/no-array-index-key -- the parts have no other identity
      <span key={index}>
        <a href={url} target="_blank" rel="noopener noreferrer" className="underline">
          {url}
        </a>
        {rest}
      </span>
    );
  });
}
