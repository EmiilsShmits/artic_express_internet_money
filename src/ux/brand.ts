/**
 * Everything that names the product lives here, so a rename is one edit.
 */
export const BRAND = {
  name: "Flexit",
  promise: "Work less. Earn more.",
  /** Shown as a small label wherever sample data is on screen. */
  showDemoBar: true,
  /**
   * Payment is off while the team looks at what the research finds:
   * "What we found" opens every result at once, with no prices.
   * Opening uses the pipeline's test unlock, which only works while no CREEM key is set.
   * Set to true to bring back prices, picking and the pay screens.
   */
  payments: false,
} as const;
