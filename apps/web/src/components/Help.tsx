export function Help() {
  return <article className="panel large-panel help-guide" aria-label="How-to guide">
    <section aria-labelledby="help-generate">
      <h2 id="help-generate">Generate a batch</h2>
      <ol>
        <li>In <strong>Studio</strong>, select <strong>Name brief</strong>. Add a short description if you have one, then select <strong>Generate names</strong>.</li>
        <li>Open <strong>Customize generation</strong> for naming purposes, inspiration words, example briefs, methods, and tone. Use <strong>Which method should I use?</strong> to compare approaches.</li>
        <li>Open <strong>Advanced controls</strong> inside that panel to refine the batch. Turn on <strong>Lock seed</strong> to rerun the same seed.</li>
      </ol>
      <p>A <strong>Naming purpose</strong> changes the default word lists and preferred length. <strong>Username</strong> formats suggestions as handles. <strong>Person or place</strong> opens options for given names and locations.</p>
      <p>Each unlocked run advances the seed if you leave it unchanged. Enter a new seed to start from it. To reproduce a batch, use the same seed, app version, settings, corpora, and lexical packs.</p>
      <p>Choose <strong>History</strong> above the results to reopen one of your last 20 generated batches. History stays on this device.</p>
    </section>
    <section aria-labelledby="help-family">
      <h2 id="help-family">Build a name from family names</h2>
      <ol>
        <li>In Studio, open <strong>Name brief → Customize generation</strong> and choose <strong>Family Tree</strong>.</li>
        <li>Enter up to 12 family names, one per line or separated by commas. Try <em>Marta, Elena</em> for names such as <em>Marlena</em>.</li>
        <li>Select <strong>Generate names</strong> and open a result to see which relatives’ names contributed. The source list stays in this browser.</li>
      </ol>
      <p>Switching methods keeps your family names. Choose <strong>Family Tree</strong> again to edit the saved draft.</p>
    </section>
    <section aria-labelledby="help-name-dna">
      <h2 id="help-name-dna">Generate names in a style you like</h2>
      <p>Choose <strong>Name DNA</strong> under <strong>Method</strong>. Enter at least two names in the same script, such as <em>Milo, Nico, Luca</em>. The preview shows length and word-part patterns, plus vowel groups for Latin spellings. Select <strong>Generate names</strong> for distinct names built around those patterns.</p>
      <p>Use <strong>Style match</strong> to explore more varied spellings with <strong>Flexible</strong> or stick closer to your examples with <strong>Close</strong>. Add <strong>Names to avoid</strong> to skip close spellings and give less weight to patterns specific to that list.</p>
      <p>Use <strong>Naming profiles</strong> to save both lists and the style setting in this browser. Turn on <strong>Learn from recent favorites</strong> to include up to six suitable names from Favorites.</p>
    </section>
    <section aria-labelledby="help-wordplay">
      <h2 id="help-wordplay">Try the Wordplay Lab</h2>
      <ol>
        <li>Open <strong>Wordplay Lab</strong> and choose a technique or <strong>Mix techniques</strong>. The Lab shares the Studio’s brief, naming mode, and filters.</li>
        <li>Give it words or a phrase to work with. Try <em>camera, camaraderie</em> for blends, <em>art, smart</em> for embedded words, or <em>Local Archive and Sync Toolkit</em> for initials.</li>
        <li>For dictionary meanings or sound-alikes, download <strong>Open English WordNet</strong> or the <strong>CMU Pronouncing Dictionary</strong> from <strong>Corpora</strong>. Installed packs work offline.</li>
        <li>Select <strong>Generate wordplay</strong> and open a result to see the source words and any dictionary evidence. Save names to your shortlist or find the batch in <strong>History</strong>.</li>
      </ol>
      <p><strong>Double meaning</strong> can find a related word when the brief gives independent cues for two readings. For a rhyming compound, try <em>night, light</em>. Choose <strong>Metaphor</strong> with the Naming Metaphors pack to explore images tied to your brief.</p>
    </section>
    <section aria-labelledby="help-meanings">
      <h2 id="help-meanings">Discover words with meanings</h2>
      <p>In <strong>Studio</strong>, choose <strong>Meaning Discovery</strong> under <strong>Method</strong>. Select <strong>Surprise me</strong> for a random selection, or enter a theme such as <em>river, current</em> and generate names. Choose a language and spelling to focus the search.</p>
      <p>Open <strong>Recorded meanings</strong> in a result’s details to see its source and pronunciation when recorded. Download <strong>Hindi and Malayalam Dictionary</strong> in <strong>Corpora</strong> for more entries, including recorded Latin spellings and IPA.</p>
    </section>
    <section aria-labelledby="help-lexical">
      <h2 id="help-lexical">Use vocabulary from another language</h2>
      <ol>
        <li>Download <strong>World Loanword Vocabulary</strong> from <strong>Corpora → Lexical packs</strong> and choose a vocabulary language.</li>
        <li>In <strong>Studio</strong>, select <strong>Linguistic roots</strong> and enter a meaning such as <em>light</em>. For Japanese or Mandarin Chinese, you can choose original script in Corpora and lower the minimum length in Advanced controls.</li>
        <li>Open a result’s details to see its recorded spelling, meaning, and borrowing history when available.</li>
      </ol>
      <p>Install <strong>Naming Metaphors</strong> and choose <strong>Wordplay</strong> for analogies. Try <em>repair, reuse</em> for ideas such as <em>Inlay</em>.</p>
      <p>For optional meaning-based ranking, download the <strong>English Semantic Model</strong> or <strong>Multilingual Semantic Model</strong> from <strong>Corpora → Lexical packs</strong> and select <strong>Use local semantic ranking</strong>. The multilingual model uses selected words in English, Hindi, and Malayalam. Ranking runs on this device.</p>
    </section>
    <section aria-labelledby="help-presets">
      <h2 id="help-presets">Generate names from presets</h2>
      <p>At the top of <strong>Studio</strong>, tick one or more presets such as <em>Indian given names</em> or <em>Birds</em>, then select <strong>Generate from presets</strong>. Each batch uses only the checked presets. Open <strong>All presets</strong> to search the full catalog.</p>
      <p><strong>Markov</strong> learns spelling patterns and works with every preset. <strong>Portmanteau</strong> combines pieces of two words, and <strong>Syllable</strong> rearranges syllable-like pieces. Those two methods need usable Latin-letter words in each selected list. Use <strong>Generate again</strong> above the results to repeat the last method and lists, or <strong>Edit presets</strong> to change your selection.</p>
      <p>With <strong>Markov</strong>, set <strong>Name format</strong> to <strong>One word</strong> or <strong>Two words</strong> for an exact word count. <strong>Automatic</strong> follows how the selected lists are structured, so a list containing entries like <em>pine nut</em> can produce names with spaces.</p>
      <p>In <strong>Corpora → Name data presets</strong>, <strong>Include</strong> adds a list to the Name brief’s training mix. <strong>Use in Markov</strong> selects a single training list and keeps the inspiration words already in your brief. Use <strong>Included only</strong> to review the active lists.</p>
    </section>
    <section aria-labelledby="help-corpus">
      <h2 id="help-corpus">Generate from your own corpus</h2>
      <ol>
        <li>Open <strong>Corpora</strong> and enter a corpus name. Paste into <strong>Training words</strong> and select <strong>Use these words</strong>, or use <strong>Import file</strong> for TXT or CSV. For a CSV table, choose the name column and check the preview before selecting <strong>Import column</strong>.</li>
        <li>Use underscores to train name parts separately. Try <code>Mira_Voss, Noli_Ross, Tavi_Mora</code> for first and last names.</li>
        <li>In <strong>Corpus combinations</strong>, use <strong>Weighted</strong> to set each corpus’s influence, <strong>Append words</strong> to pool entries, or <strong>Join by position</strong> to pair rows. Name and save the current combination to load it again later.</li>
        <li>Use <strong>Include</strong> in <strong>Corpora</strong> to switch each corpus on or off. To use your custom corpus alone, select <strong>Disable all</strong>, then include your custom corpus. Return to Studio, choose <strong>Markov</strong>, clear <strong>Inspiration words</strong>, and generate.</li>
      </ol>
      <p>For Markov names based on typed words, add them to <strong>Inspiration words</strong>. Select <strong>Disable all</strong> in Corpora to generate from those words alone.</p>
      <p>Use <strong>Corpus to edit</strong> to switch lists or start a new one. Each list keeps its own draft. Select <strong>Use these words</strong> to apply it.</p>
    </section>
    <section aria-labelledby="help-shortlist">
      <h2 id="help-shortlist">Save and share a shortlist</h2>
      <ul>
        <li>Bookmark a name to save it to <strong>Favorites</strong>. Create a collection in <strong>Saved names</strong>, then open a name’s details to add it.</li>
        <li>Use the arrow on a result card to see its scores, preview the typography, or choose <strong>Generate variations</strong>. Select <strong>Back to results</strong> to return to the original batch.</li>
        <li>In <strong>Saved names</strong>, select two to four names in a collection and choose <strong>Compare names</strong>.</li>
        <li>Use <strong>Export → Share results</strong> for a link to the exact batch. <strong>Share configuration</strong> shares the seed and settings from that batch, with the brief and inspiration words optional.</li>
        <li>Opening a configuration link shows a preview. Select <strong>Apply configuration</strong> to use its settings or <strong>Keep my workspace</strong> to go back to your draft.</li>
        <li>Download the results as TXT, CSV, or JSON. Choose <strong>Export results and settings</strong> to include the settings used for that batch. A current batch can also include its custom corpus.</li>
      </ul>
    </section>
    <section aria-labelledby="help-explore-name">
      <h2 id="help-explore-name">Explore how a name connects to other words</h2>
      <p>Open a result’s details and select <strong>Semantic Explorer</strong>. Follow a source word or search for another spelling. Open <strong>Compare meanings by language</strong> to distinguish exact records, related spellings, and accent-insensitive Latin matches. Devanagari and Malayalam spellings can also show a Latin script guide. Pronunciations appear separately where a dictionary records them.</p>
      <p>Open <strong>Name Genealogy</strong> to see the name’s parent, variations, and source words. <strong>Generate variations</strong> adds branches. The links stay in your workspace and travel with a workspace backup.</p>
    </section>
    <section aria-labelledby="help-offline">
      <h2 id="help-offline">Use it offline</h2>
      <p>Open the app while connected and wait for <strong>Offline ready</strong> in the header. You can then reload, generate names, and access saved collections in the same browser while offline.</p>
      <p>Choose <strong>Workspace backup</strong> at the bottom of the app to save your drafts, lists, combinations, saved names, history, and lexical pack versions. On another device, choose the file in the same dialog, review it, and select <strong>Replace workspace</strong>. Use the pack checklist to download matching versions. You can reopen <strong>Workspace backup</strong> to finish later.</p>
    </section>
    <section aria-labelledby="help-socials">
      <h2 id="help-socials">Research a shortlist</h2>
      <p>In <strong>Saved names</strong>, choose up to four names and select <strong>Research shortlist</strong>. Choose the sources and review the queries before selecting <strong>Check public records</strong>. Missing records leave availability and trademark clearance unverified.</p>
      <p>In a result’s details, open <strong>Research this name → Social search</strong>. Select <strong>Search public profiles</strong> to look up the candidate on Bluesky and Mastodon.social. Use the platform links to continue your research. An empty search leaves account availability unverified.</p>
    </section>
    <section aria-labelledby="help-review">
      <h2 id="help-review">Help evaluate name suggestions</h2>
      <p>Rate two anonymous lists for a brief and see which names you remember. You can download ratings for any completed brief. <a href="./review/">Take a blind naming review</a></p>
    </section>
  </article>
}
