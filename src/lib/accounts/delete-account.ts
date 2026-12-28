/** The database and storage, passed in so the order can be tested without either. */
export type DeleteDependencies = {
  findBusinessIds: () => Promise<string[]>;
  /** The next files of a business, at most a page of them. */
  listFiles: (businessId: string) => Promise<string[]>;
  removeFiles: (paths: string[]) => Promise<void>;
  removeInvitation: () => Promise<void>;
  /** The database then deletes everything that belongs to the account. */
  deleteUser: () => Promise<void>;
};

const MAX_PAGES = 50;

/**
 * Deletes everything an owner has with us. The account goes last: if a step
 * fails, the owner can still sign in and try again. The other way round, files
 * could stay behind that nobody can find any more.
 */
export async function deleteAccount(deps: DeleteDependencies): Promise<void> {
  for (const businessId of await deps.findBusinessIds()) {
    let page = 0;
    for (let files = await deps.listFiles(businessId); files.length > 0; files = await deps.listFiles(businessId)) {
      if (++page > MAX_PAGES) throw new Error("The files are not going away");
      await deps.removeFiles(files);
    }
  }
  await deps.removeInvitation();
  await deps.deleteUser();
}
