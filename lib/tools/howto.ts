/**
 * The steps of a tool, as schema.org.
 *
 * Every tool page already spells out what to do, in three or four
 * steps, in the page's own words. A search engine cannot see that
 * prose; `HowTo` can, and so can anything else that reads structured
 * data — including the crawlers that feed a language model.
 *
 * Google retired the HowTo rich result in 2023, so this will not draw
 * a special box in the results. It is here because the data is true
 * and it is free: the same steps, in a shape a machine can read.
 */

/** One step of a tool, in the words the page uses. */
export interface HowToStep {
  /** The name of the step. */
  title: string;
  /** What the step does. */
  body: string;
}

/**
 * The HowTo for a tool.
 *
 * `name` is the job the tool does, the steps are the page's own, and
 * every step points at the page it lives on.
 */
export function howToJsonLd(
  name: string,
  description: string,
  steps: HowToStep[],
  url: string,
  toolName: string,
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name,
    description,
    tool: [{ "@type": "HowToTool", name: toolName }],
    step: steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: step.title,
      text: step.body,
      url,
    })),
  };
}
