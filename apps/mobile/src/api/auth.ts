import type { UpdateUserPreferences } from '@/types';
import { sdk } from './client';

/**
 * The signed-in user's profile and preferences.
 *
 * There is no `updateMe` posting a first and last name to
 * `PATCH /v1/users/me`: no such route exists — a profile is edited by an
 * administrator in the web app — so a Save button wired to it would return
 * 404 every time it was pressed.
 */

export const authApi = {
  async getMe() {
    return sdk.requestData(sdk.GET('/v1/users/me'));
  },

  async getPreferences() {
    return sdk.requestData(sdk.GET('/v1/users/me/preferences'));
  },

  /** The payload is flat: `notifyInAppSpeeding`, `distanceUnit`, and so on. */
  async updatePreferences(data: UpdateUserPreferences) {
    return sdk.requestData(sdk.PATCH('/v1/users/me/preferences', { body: data }));
  },
};
