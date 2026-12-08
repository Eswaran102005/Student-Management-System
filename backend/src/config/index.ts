import env from './environment';
export { env };
export const config = env;
export { connectDatabase, disconnectDatabase } from './database';
export default env;
