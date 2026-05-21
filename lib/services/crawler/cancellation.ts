import CrawlJob from "@/lib/models/crawl-job";

/**
 * CancellationToken manages cancellation state for a crawl job.
 *
 * The CrawlerService checks this token before each page fetch.
 * When the job status is "cancelling", the token signals the crawler
 * to stop fetching new pages. After any in-flight fetch completes,
 * the crawler calls markCancelled() to transition the job to "cancelled".
 *
 * Documents already ingested during the crawl are retained.
 */
export class CancellationToken {
  private cancelled = false;

  /**
   * Query the database to check if the job status is "cancelling".
   * Updates the internal cancelled state accordingly.
   * @returns true if the job is in "cancelling" status
   */
  async checkCancelled(jobId: string): Promise<boolean> {
    const job = await CrawlJob.findById(jobId).select("status").lean();
    if (job && job.status === "cancelling") {
      this.cancelled = true;
    }
    return this.cancelled;
  }

  /**
   * Returns the current cancellation state without querying the database.
   * Use this for fast checks between async operations.
   */
  isCancelled(): boolean {
    return this.cancelled;
  }

  /**
   * Transition the job status from "cancelling" to "cancelled".
   * Called after any in-flight page fetch completes (up to 30s timeout).
   * Sets completedAt timestamp on the job.
   */
  async markCancelled(jobId: string): Promise<void> {
    await CrawlJob.findOneAndUpdate(
      { _id: jobId, status: "cancelling" },
      { status: "cancelled", completedAt: new Date() }
    );
    this.cancelled = true;
  }
}
