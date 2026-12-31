import { MongoClient } from "mongodb";

/** @param {string} uri */
export function storeClient(uri) {
  const client = new MongoClient(uri, {
    maxPoolSize: 24,
    connectTimeoutMS: 30000,
    serverSelectionTimeoutMS: 45000,
    waitQueueTimeoutMS: 60000,
  });
  // Use the driver's parsed settings, including SRV defaults and TLS aliases.
  const options = client.options;
  const loopback =
    !options.srvHost &&
    options.hosts.length > 0 &&
    options.hosts.every(({ host }) =>
      ["localhost", "127.0.0.1", "::1"].includes(host),
    );
  if (
    !loopback &&
    (!options.tls ||
      !options.credentials ||
      options.tlsInsecure ||
      options.rejectUnauthorized === false ||
      options.checkServerIdentity)
  )
    throw Error("Remote MongoDB requires authentication and verified TLS.");
  return client;
}
