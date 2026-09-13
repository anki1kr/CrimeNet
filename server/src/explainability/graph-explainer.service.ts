import type { CentralityResult } from '../graph/analytics/centrality.service.js';
import type { CommunityMember } from '../graph/analytics/community.service.js';
import type { LinkPrediction } from '../graph/analytics/link-prediction.service.js';
import type { TransactionAnomaly, CallBurstAnomaly } from '../graph/anomaly/anomaly-detection.service.js';

export interface Explained<T> {
  data: T;
  explanation: string;
}

/**
 * Generates human-readable, numerically-grounded explanations for centrality results.
 */
export function explainCentrality(result: CentralityResult): Explained<CentralityResult> {
  let explanation = '';
  const scoreFmt = result.score.toFixed(3);

  switch (result.algorithm) {
    case 'pagerank':
      explanation = `PageRank score of ${scoreFmt} indicates high overall influence based on the number and quality of inbound links.`;
      break;
    case 'degree':
      // Degree in GDS often maps to total direct connections
      explanation = `Degree centrality of ${scoreFmt} signifies this node is directly connected to ${Math.round(result.score)} other entities.`;
      break;
    case 'betweenness':
      explanation = `Betweenness score of ${scoreFmt}. This node acts as a critical bridge connecting different clusters in the network.`;
      break;
    default:
      explanation = `Centrality score of ${scoreFmt} via ${result.algorithm}.`;
  }

  return { data: result, explanation };
}

/**
 * Generates human-readable explanations for community detection results.
 */
export function explainCommunity(result: CommunityMember, communitySize: number): Explained<CommunityMember> {
  return {
    data: result,
    explanation: `Assigned to Community #${result.communityId} via the Louvain algorithm. This community contains ${communitySize} strongly connected members.`,
  };
}

/**
 * Generates human-readable explanations for link prediction results.
 */
export function explainLinkPrediction(result: LinkPrediction): Explained<LinkPrediction> {
  const cn = result.commonNeighbors;
  const jaccard = result.jaccardScore.toFixed(2);
  const aa = result.adamicAdarScore.toFixed(2);

  return {
    data: result,
    explanation: `Predicted link based on ${cn} shared connections. Jaccard similarity is ${jaccard}, and Adamic-Adar score is ${aa}, indicating a high likelihood of an unrecorded relationship.`,
  };
}

/**
 * Generates human-readable explanations for transaction anomalies.
 */
export function explainTransactionAnomaly(result: TransactionAnomaly): Explained<TransactionAnomaly> {
  const reasons: string[] = [];
  if (result.zScore !== null && result.zScore > 3) {
    reasons.push(`a Z-Score of ${result.zScore.toFixed(2)} (>3σ deviation)`);
  }
  if (result.isIqrOutlier) {
    reasons.push(`failing the 1.5×IQR boundary test`);
  }

  const amt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(result.amount);
  const reasonText = reasons.length > 0 ? reasons.join(' and ') : 'unusual volume';

  return {
    data: result,
    explanation: `Transaction of ${amt} flagged as anomalous due to ${reasonText}.`,
  };
}

/**
 * Generates human-readable explanations for call burst anomalies.
 */
export function explainCallBurstAnomaly(result: CallBurstAnomaly): Explained<CallBurstAnomaly> {
  const hours = ((result.windowEnd.getTime() - result.windowStart.getTime()) / (1000 * 60 * 60)).toFixed(1);
  return {
    data: result,
    explanation: `Anomalous burst of ${result.callCount} calls over a ${hours}-hour window (avg ${result.callsPerHour.toFixed(1)} calls/hr).`,
  };
}
