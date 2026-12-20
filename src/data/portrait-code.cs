// Illustrative C#: the kind of code the portrait is drawn with.
using Microsoft.Extensions.Logging;

namespace Onboarding.Import;

public sealed record ImportResult(
    int Posted,
    int Skipped,
    IReadOnlyList<string> Failures);

public sealed class BranchImporter(
    IErpGateway erp,
    ISourceReader source,
    ILogger<BranchImporter> log)
{
    private const int BatchSize = 500;

    public async Task<ImportResult> RunAsync(
        Branch branch, DateOnly from, CancellationToken ct)
    {
        var posted = 0;
        var skipped = 0;
        var failures = new List<string>();

        var batches = source.ReadVouchersAsync(
            branch.Code, from, BatchSize, ct);

        await foreach (var batch in batches)
        {
            foreach (var voucher in batch.OrderBy(v => v.Date))
            {
                var entry = LedgerMapper.ToEntry(voucher, branch);

                if (!entry.IsBalanced)
                {
                    log.LogWarning("Unbalanced: {Number}",
                        voucher.Number);
                    failures.Add(voucher.Number);
                    continue;
                }

                // Safe to re-run: skip what is already posted.
                if (await erp.ExistsAsync(entry.Reference, ct))
                {
                    skipped++;
                    continue;
                }

                await erp.PostAsync(entry, ct);
                posted++;
            }
        }

        log.LogInformation("{Branch}: {Posted} posted",
            branch.Code, posted);
        return new ImportResult(posted, skipped, failures);
    }
}

public static class LedgerMapper
{
    public static LedgerEntry ToEntry(
        SourceVoucher v, Branch branch) => new()
    {
        Reference = $"{branch.Code}-{v.Number}",
        Date = v.Date,
        Lines = v.Lines
            .Select(l => new LedgerLine(
                l.Account, l.Debit, l.Credit, l.NetWeight))
            .ToList(),
    };
}

public sealed class StockReconciler(AppDbContext db)
{
    public async Task<decimal> WeightGapAsync(
        string branch, CancellationToken ct)
    {
        var expected = await db.SourceStock
            .Where(s => s.Branch == branch)
            .SumAsync(s => s.NetWeight, ct);

        var actual = await db.Stock
            .Where(s => s.Branch == branch)
            .SumAsync(s => s.NetWeight, ct);

        return expected - actual;
    }
}
