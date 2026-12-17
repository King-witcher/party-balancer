export interface IRatingSystem<TRating> {
  /** Probabilidade (0 a 1) de o primeiro time vencer. */
  expectedTeams(first: TRating[], second: TRating[]): number

  computeTeams(
    first: TRating[],
    second: TRating[],
    score: number
  ): [newFirst: TRating[], newSecond: TRating[]]

  isCalibrated(rating: TRating): boolean

  getInitialRating(): TRating
}
