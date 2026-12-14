declare namespace Cloudflare {
  interface Env {
    CUSTODES_ADMIN_INVITE_HASH?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
