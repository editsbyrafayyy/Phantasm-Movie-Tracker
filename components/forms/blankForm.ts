import type { RatingForm } from './RatingFormFields';

/** Log a film before anything's been typed, also used by its loading screen. */
export const BLANK_FORM: RatingForm = {
  title:        '',
  omdbId:       '',
  subgenre:     '',
  secondaryTag: '',
  recommend:    '',
  atmosphere:   '',
  story:        '',
  characters:   '',
  pacing:       '',
  visuals:      '',
  thrill:       '',
  sound:        '',
  impact:       '',
  bonus:        0,
  notes:        '',
};
