// Vercel function. A missing or weak password, or a missing token, disables this
// endpoint. Grant CMS_GITHUB_TOKEN contents read/write only for Keiken_web.
import { createEditor } from '../server/editor.js';

export default createEditor();
