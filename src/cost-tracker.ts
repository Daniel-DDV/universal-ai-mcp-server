import {
  CostEntry,
  CostConstraints,
  UsageReport,
  UniversalProviderType,
  TaskType
} from "./universal-types.js";

/**
 * Cost tracking and management system
 */
export class CostTracker {
  private entries: CostEntry[] = [];
  private constraints: CostConstraints;
  private alertCallbacks: Array<(message: string, cost: number) => void> = [];
  private dailySpend: Map<string, number> = new Map(); // date -> cost
  private monthlySpend: Map<string, number> = new Map(); // month -> cost

  constructor(constraints: CostConstraints = {}) {
    this.constraints = {
      maxCostPerRequest: 1.00,
      maxDailyCost: 10.00,
      maxMonthlyCost: 100.00,
      alertThresholds: [0.50, 0.80, 0.95],
      ...constraints
    };
  }

  /**
   * Track a new usage entry
   */
  trackUsage(
    provider: UniversalProviderType,
    model: string,
    inputTokens: number,
    outputTokens: number,
    totalCost: number,
    sessionId?: string,
    userId?: string,
    taskType?: TaskType
  ): void {
    const entry: CostEntry = {
      timestamp: new Date(),
      provider,
      model,
      inputTokens,
      outputTokens,
      totalCost,
      sessionId,
      userId,
      taskType
    };

    this.entries.push(entry);
    this.updateSpendingTotals(entry);
    this.checkConstraints(entry);
  }

  /**
   * Check if a request would violate cost constraints
   */
  canAffordRequest(estimatedCost: number): boolean {
    // Check per-request limit
    if (this.constraints.maxCostPerRequest && 
        estimatedCost > this.constraints.maxCostPerRequest) {
      return false;
    }

    // Check daily limit
    const today = this.getDateKey(new Date());
    const todaySpend = this.dailySpend.get(today) || 0;
    if (this.constraints.maxDailyCost && 
        todaySpend + estimatedCost > this.constraints.maxDailyCost) {
      return false;
    }

    // Check monthly limit
    const thisMonth = this.getMonthKey(new Date());
    const monthSpend = this.monthlySpend.get(thisMonth) || 0;
    if (this.constraints.maxMonthlyCost && 
        monthSpend + estimatedCost > this.constraints.maxMonthlyCost) {
      return false;
    }

    return true;
  }

  /**
   * Get usage report for a time frame
   */
  getUsageReport(timeframe: {
    start: Date;
    end: Date;
  }): UsageReport {
    const relevantEntries = this.entries.filter(entry =>
      entry.timestamp >= timeframe.start && entry.timestamp <= timeframe.end
    );

    if (relevantEntries.length === 0) {
      return this.createEmptyReport(timeframe);
    }

    // Calculate totals
    const totalCost = relevantEntries.reduce((sum, entry) => sum + entry.totalCost, 0);
    const totalInput = relevantEntries.reduce((sum, entry) => sum + entry.inputTokens, 0);
    const totalOutput = relevantEntries.reduce((sum, entry) => sum + entry.outputTokens, 0);
    const requestCount = relevantEntries.length;

    // Group by provider
    const costByProvider: Record<string, number> = {};
    const tokensByProvider: Record<string, { input: number; output: number }> = {};
    
    relevantEntries.forEach(entry => {
      costByProvider[entry.provider] = (costByProvider[entry.provider] || 0) + entry.totalCost;
      
      if (!tokensByProvider[entry.provider]) {
        tokensByProvider[entry.provider] = { input: 0, output: 0 };
      }
      tokensByProvider[entry.provider].input += entry.inputTokens;
      tokensByProvider[entry.provider].output += entry.outputTokens;
    });

    // Group by model
    const costByModel: Record<string, number> = {};
    relevantEntries.forEach(entry => {
      const modelKey = `${entry.provider}:${entry.model}`;
      costByModel[modelKey] = (costByModel[modelKey] || 0) + entry.totalCost;
    });

    // Calculate top models
    const topModels = Object.entries(costByModel)
      .map(([model, cost]) => {
        const usage = relevantEntries.filter(e => 
          `${e.provider}:${e.model}` === model
        ).length;
        return { model, usage, cost };
      })
      .sort((a, b) => b.cost - a.cost)
      .slice(0, 10);

    return {
      timeframe,
      totalCost,
      costByProvider,
      costByModel,
      tokenUsage: {
        totalInput,
        totalOutput,
        byProvider: tokensByProvider
      },
      requestCount,
      averageLatency: 0, // Would need latency tracking
      successRate: 1.0, // Would need error tracking
      topModels,
      optimizationOpportunities: this.generateOptimizationSuggestions(relevantEntries)
    };
  }

  /**
   * Get current spending status
   */
  getSpendingStatus(): {
    today: number;
    thisMonth: number;
    dailyLimit: number | undefined;
    monthlyLimit: number | undefined;
    dailyRemaining: number | undefined;
    monthlyRemaining: number | undefined;
  } {
    const today = this.getDateKey(new Date());
    const thisMonth = this.getMonthKey(new Date());
    
    const todaySpend = this.dailySpend.get(today) || 0;
    const monthSpend = this.monthlySpend.get(thisMonth) || 0;

    return {
      today: todaySpend,
      thisMonth: monthSpend,
      dailyLimit: this.constraints.maxDailyCost,
      monthlyLimit: this.constraints.maxMonthlyCost,
      dailyRemaining: this.constraints.maxDailyCost 
        ? this.constraints.maxDailyCost - todaySpend 
        : undefined,
      monthlyRemaining: this.constraints.maxMonthlyCost 
        ? this.constraints.maxMonthlyCost - monthSpend 
        : undefined
    };
  }

  /**
   * Add alert callback
   */
  onAlert(callback: (message: string, cost: number) => void): void {
    this.alertCallbacks.push(callback);
  }

  /**
   * Update cost constraints
   */
  updateConstraints(newConstraints: Partial<CostConstraints>): void {
    this.constraints = { ...this.constraints, ...newConstraints };
  }

  /**
   * Clear old entries (for memory management)
   */
  clearOldEntries(olderThanDays: number = 90): number {
    const cutoffDate = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);
    const initialCount = this.entries.length;
    
    this.entries = this.entries.filter(entry => entry.timestamp >= cutoffDate);
    
    return initialCount - this.entries.length;
  }

  /**
   * Export entries for analysis
   */
  exportEntries(format: "json" | "csv" = "json"): string {
    if (format === "csv") {
      const headers = [
        "timestamp", "provider", "model", "inputTokens", "outputTokens", 
        "totalCost", "sessionId", "userId", "taskType"
      ];
      
      const rows = this.entries.map(entry => [
        entry.timestamp.toISOString(),
        entry.provider,
        entry.model,
        entry.inputTokens.toString(),
        entry.outputTokens.toString(),
        entry.totalCost.toFixed(4),
        entry.sessionId || "",
        entry.userId || "",
        entry.taskType || ""
      ]);

      return [headers.join(","), ...rows.map(row => row.join(","))].join("\n");
    }

    return JSON.stringify(this.entries, null, 2);
  }

  /**
   * Import entries from backup
   */
  importEntries(data: string, format: "json" | "csv" = "json"): number {
    let importedEntries: CostEntry[];

    try {
      if (format === "json") {
        importedEntries = JSON.parse(data);
      } else {
        // Simple CSV parsing
        const lines = data.split("\n");
        const headers = lines[0].split(",");
        importedEntries = lines.slice(1).map(line => {
          const values = line.split(",");
          return {
            timestamp: new Date(values[0]),
            provider: values[1] as UniversalProviderType,
            model: values[2],
            inputTokens: parseInt(values[3]),
            outputTokens: parseInt(values[4]),
            totalCost: parseFloat(values[5]),
            sessionId: values[6] || undefined,
            userId: values[7] || undefined,
            taskType: values[8] as TaskType || undefined
          };
        });
      }

      this.entries.push(...importedEntries);
      
      // Rebuild spending totals
      this.rebuildSpendingTotals();
      
      return importedEntries.length;
      
    } catch (error) {
      throw new Error(`Failed to import entries: ${error}`);
    }
  }

  /**
   * Update spending totals
   */
  private updateSpendingTotals(entry: CostEntry): void {
    const dateKey = this.getDateKey(entry.timestamp);
    const monthKey = this.getMonthKey(entry.timestamp);

    this.dailySpend.set(dateKey, (this.dailySpend.get(dateKey) || 0) + entry.totalCost);
    this.monthlySpend.set(monthKey, (this.monthlySpend.get(monthKey) || 0) + entry.totalCost);
  }

  /**
   * Rebuild spending totals from entries
   */
  private rebuildSpendingTotals(): void {
    this.dailySpend.clear();
    this.monthlySpend.clear();

    this.entries.forEach(entry => {
      this.updateSpendingTotals(entry);
    });
  }

  /**
   * Check cost constraints and trigger alerts
   */
  private checkConstraints(entry: CostEntry): void {
    const today = this.getDateKey(entry.timestamp);
    const thisMonth = this.getMonthKey(entry.timestamp);
    
    const todaySpend = this.dailySpend.get(today) || 0;
    const monthSpend = this.monthlySpend.get(thisMonth) || 0;

    // Check daily constraints
    if (this.constraints.maxDailyCost) {
      const dailyPercent = todaySpend / this.constraints.maxDailyCost;
      this.checkAlertThresholds("daily", dailyPercent, todaySpend);
      
      if (todaySpend >= this.constraints.maxDailyCost) {
        this.triggerAlert("Daily spending limit exceeded", todaySpend);
      }
    }

    // Check monthly constraints
    if (this.constraints.maxMonthlyCost) {
      const monthlyPercent = monthSpend / this.constraints.maxMonthlyCost;
      this.checkAlertThresholds("monthly", monthlyPercent, monthSpend);
      
      if (monthSpend >= this.constraints.maxMonthlyCost) {
        this.triggerAlert("Monthly spending limit exceeded", monthSpend);
      }
    }

    // Check per-request constraints
    if (this.constraints.maxCostPerRequest && 
        entry.totalCost > this.constraints.maxCostPerRequest) {
      this.triggerAlert("Single request cost limit exceeded", entry.totalCost);
    }
  }

  /**
   * Check alert thresholds
   */
  private checkAlertThresholds(
    period: "daily" | "monthly", 
    percent: number, 
    amount: number
  ): void {
    if (!this.constraints.alertThresholds) return;

    for (const threshold of this.constraints.alertThresholds) {
      if (percent >= threshold && percent < threshold + 0.05) { // Small buffer to avoid duplicate alerts
        this.triggerAlert(
          `${Math.round(threshold * 100)}% of ${period} spending limit reached`,
          amount
        );
      }
    }
  }

  /**
   * Trigger alert
   */
  private triggerAlert(message: string, cost: number): void {
    this.alertCallbacks.forEach(callback => {
      try {
        callback(message, cost);
      } catch (error) {
        console.error("Error in cost alert callback:", error);
      }
    });
  }

  /**
   * Generate optimization suggestions
   */
  private generateOptimizationSuggestions(entries: CostEntry[]): Array<{
    suggestion: string;
    potentialSavings: number;
    impact: "low" | "medium" | "high";
  }> {
    const suggestions: Array<{
      suggestion: string;
      potentialSavings: number;
      impact: "low" | "medium" | "high";
    }> = [];

    // Analyze provider usage patterns
    const providerCosts: Record<string, number> = {};
    entries.forEach(entry => {
      providerCosts[entry.provider] = (providerCosts[entry.provider] || 0) + entry.totalCost;
    });

    // Check for expensive provider usage
    const totalCost = entries.reduce((sum, e) => sum + e.totalCost, 0);
    Object.entries(providerCosts).forEach(([provider, cost]) => {
      if (cost / totalCost > 0.6 && provider !== "ollama") {
        const potentialSavings = cost * 0.3; // Estimate 30% savings by optimizing
        suggestions.push({
          suggestion: `Consider using more cost-effective models. ${provider} accounts for ${Math.round(cost/totalCost*100)}% of spending`,
          potentialSavings,
          impact: potentialSavings > totalCost * 0.1 ? "high" : "medium"
        });
      }
    });

    // Check for high per-request costs
    const highCostRequests = entries.filter(e => e.totalCost > 0.05);
    if (highCostRequests.length > entries.length * 0.2) {
      const avgHighCost = highCostRequests.reduce((sum, e) => sum + e.totalCost, 0) / highCostRequests.length;
      suggestions.push({
        suggestion: "Many requests have high costs. Consider using budget models for simpler tasks",
        potentialSavings: highCostRequests.length * avgHighCost * 0.4,
        impact: "medium"
      });
    }

    // Suggest local models if privacy allows
    if (!entries.some(e => e.provider === "ollama")) {
      suggestions.push({
        suggestion: "Consider using local models (Ollama) for privacy-safe tasks to reduce costs",
        potentialSavings: totalCost * 0.2,
        impact: "medium"
      });
    }

    return suggestions.slice(0, 5); // Return top 5 suggestions
  }

  /**
   * Create empty report
   */
  private createEmptyReport(timeframe: { start: Date; end: Date }): UsageReport {
    return {
      timeframe,
      totalCost: 0,
      costByProvider: {},
      costByModel: {},
      tokenUsage: {
        totalInput: 0,
        totalOutput: 0,
        byProvider: {}
      },
      requestCount: 0,
      averageLatency: 0,
      successRate: 1.0,
      topModels: [],
      optimizationOpportunities: []
    };
  }

  /**
   * Get date key for daily tracking
   */
  private getDateKey(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  /**
   * Get month key for monthly tracking
   */
  private getMonthKey(date: Date): string {
    return `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
  }
}