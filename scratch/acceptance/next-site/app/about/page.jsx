import Tabs from '../components/Tabs';

export default function About() {
  return (
    <>
      <h1>About</h1>
      <Tabs />
      <details>
        <summary>Do you ship abroad?</summary>
        <p>Within Europe, yes. Further afield by arrangement.</p>
      </details>
      <details>
        <summary>How long does a commission take?</summary>
        <p>Usually eight to twelve weeks.</p>
      </details>
    </>
  );
}
