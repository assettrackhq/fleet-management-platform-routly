export { unexpectedEmptyBody } from '@routly/sdk';
export { checkApiHealth, getApiStaticUrl } from './health';
export { setTokenGetter, setUnauthorizedHandler } from './transport';

import { sdk } from './transport';

export { sdk };
export const { toApiError, requestData: request, requestEmpty, downloadBlob } = sdk;
