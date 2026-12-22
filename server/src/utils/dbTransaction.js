import mongoose from 'mongoose';

function isStandaloneTransactionError(error) {
  const message = error?.message || '';
  return (
    error?.code === 20 ||
    message.includes('Transaction numbers are only allowed on a replica set') ||
    message.includes('does not support transactions')
  );
}

/**
 * Executes work inside a MongoDB transaction when running against a replica set
 * (Atlas or MongoMemoryReplSet), and falls back cleanly on standalone dev instances.
 */
export async function runWithTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    if (isStandaloneTransactionError(error)) {
      return work(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}
