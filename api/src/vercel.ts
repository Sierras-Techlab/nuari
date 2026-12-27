import { createApiApplication } from './application.js';

const app = await createApiApplication();
await app.init();

export default app.getHttpAdapter().getInstance();
