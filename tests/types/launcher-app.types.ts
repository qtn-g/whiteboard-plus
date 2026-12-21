/** Chrome's save window's file, as far as a backup writes it: into a list rather than onto a disk. */
export interface FakeFileHandle {
  readonly name: string;
  createWritable(): Promise<{ write(blob: Blob): Promise<void>; close(): Promise<undefined> }>;
}
