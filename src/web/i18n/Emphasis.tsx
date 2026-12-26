/** Shows what stands between two asterisks in bold, so that a text stays one sentence. */
export const Emphasis = ({ text }: { text: string }) =>
  text
    .split('*')
    .map((part, index) => (index % 2 === 1 ? <strong key={index}>{part}</strong> : part));
