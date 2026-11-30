export function Help() {
  return <article className="panel large-panel help-guide" aria-label="How-to guide">
    <section aria-labelledby="help-generate">
      <h2 id="help-generate">Generate a batch</h2>
      <ol>
        <li>In <strong>Studio</strong>, choose Brand, Project, Username, or Fantasy.</li>
        <li>Describe what you’re naming and add a few comma-separated inspiration words. For a camera app, try <em>Lens, Sync, Together</em>.</li>
        <li>Choose <strong>Hybrid</strong> for a mix of approaches or pick a single method. Select <strong>Generate names</strong>.</li>
        <li>Open <strong>Advanced controls</strong> to refine the batch. Change the seed for a different batch, or relax a filter if no names match.</li>
      </ol>
      <p>Keep the same seed, app version, settings, and corpora to reproduce a batch.</p>
    </section>
    <section aria-labelledby="help-corpus">
      <h2 id="help-corpus">Generate from your own corpus</h2>
      <ol>
        <li>Open <strong>Corpora</strong>. Paste into <strong>Training words</strong> and select <strong>Use these words</strong>, or use <strong>Import file</strong> for TXT or CSV.</li>
        <li>Use underscores to train name parts separately. Try <code>Mira_Voss, Noli_Ross, Tavi_Mora</code> for first and last names.</li>
        <li>In <strong>Studio → Advanced controls → Corpus combination</strong>, use <strong>Weighted</strong> to set each corpus’s influence, <strong>Append words</strong> to pool entries, or <strong>Join by position</strong> to pair rows.</li>
        <li>Set weights or select corpora in <strong>Corpora</strong>. Turn off the built-in corpora to use your words on their own. Return to Studio, choose <strong>Markov</strong>, and generate.</li>
      </ol>
    </section>
    <section aria-labelledby="help-shortlist">
      <h2 id="help-shortlist">Save and share a shortlist</h2>
      <ul>
        <li>Bookmark a name to save it to <strong>Favorites</strong>. Create a collection in <strong>Saved names</strong>, then open a name’s details to add it.</li>
        <li>Use the arrow on a result card to see its scores, preview the typography, or choose <strong>Generate variations</strong>.</li>
        <li>Use <strong>Export → Share results</strong> for a link to the exact batch. <strong>Share configuration</strong> shares the seed and settings, with the brief and inspiration words optional.</li>
        <li>Download the results as TXT, CSV, or JSON. Choose <strong>Export results and settings</strong> to include your settings and custom corpus in a file.</li>
      </ul>
    </section>
    <section aria-labelledby="help-offline">
      <h2 id="help-offline">Use it offline</h2>
      <p>Open the app while connected and wait for <strong>Offline ready</strong> in the header. You can then reload, generate names, and access saved collections in the same browser while offline. Export a shortlist as a file to take it to another device.</p>
    </section>
  </article>
}
