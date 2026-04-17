const { sidejobs, trackConfigs } = require("../data/sidejobs");

const skillTrackMap = {
  content: ["content", "digital"],
  design: ["design", "content"],
  writing: ["writing", "content"],
  editing: ["editing", "content"],
  tutoring: ["tutoring", "digital"],
  office: ["assistant", "tutoring"],
  sales: ["sales", "assistant"],
  coding: ["digital", "assistant"]
};

function scoreTrack(payload, track) {
  let score = 40;

  if (track === "resell") {
    if (!payload.acceptCamera) score += 10;
    if (payload.acceptSales) score += 8;
    if (payload.dailyTime <= 90) score += 8;
    if (payload.riskLevel === "low") score += 8;
    if (payload.skillLevel === "none") score += 12;
    if (payload.skillLevel !== "none") score -= 10;
    if (payload.specificSkill) score -= 16;
  }

  if (track === "content") {
    if (payload.dailyTime >= 45) score += 10;
    if (payload.acceptCamera) score += 8;
    if (payload.specificSkill === "content" || payload.specificSkill === "writing" || payload.specificSkill === "editing") score += 18;
  }

  if (track === "design") {
    if (payload.skillLevel === "skilled") score += 16;
    if (payload.specificSkill === "design") score += 24;
  }

  if (track === "writing") {
    if (payload.skillLevel !== "none") score += 10;
    if (payload.specificSkill === "writing") score += 24;
  }

  if (track === "editing") {
    if (payload.skillLevel === "skilled") score += 16;
    if (payload.specificSkill === "editing") score += 24;
  }

  if (track === "tutoring") {
    if (payload.acceptSales) score += 6;
    if (payload.skillLevel !== "none") score += 8;
    if (payload.specificSkill === "tutoring" || payload.specificSkill === "office") score += 18;
  }

  if (track === "digital") {
    if (payload.dailyTime >= 30) score += 6;
    if (payload.skillLevel !== "none") score += 8;
    if (payload.specificSkill === "coding" || payload.specificSkill === "content") score += 16;
  }

  if (track === "assistant") {
    if (payload.acceptSales) score += 8;
    if (payload.dailyTime >= 45) score += 6;
    if (payload.specificSkill === "office" || payload.specificSkill === "sales" || payload.specificSkill === "coding") score += 16;
  }

  if (track === "local") {
    if (payload.acceptSales) score += 6;
    if (payload.dailyTime <= 90) score += 6;
    if (payload.riskLevel === "low") score += 6;
  }

  if (track === "sales") {
    if (payload.acceptSales) score += 12;
    if (payload.specificSkill === "sales") score += 22;
    if (!payload.acceptSales) score -= 14;
  }

  return score;
}

function scoreSidejob(payload, item) {
  let score = scoreTrack(payload, item.track);

  if (item.fitUserTypes.includes(payload.userType)) score += 6;
  if (item.cameraRequired === payload.acceptCamera) score += 2;
  if (!item.cameraRequired && !payload.acceptCamera) score += 2;
  if (item.salesRequired === payload.acceptSales) score += 3;
  if (item.skillNeed === payload.skillLevel) score += 6;
  if (item.skillNeed === "basic" && payload.skillLevel === "skilled") score += 3;
  if (item.riskLevel === payload.riskLevel) score += 3;

  const preferredTracks = skillTrackMap[payload.specificSkill] || [];
  if (preferredTracks.includes(item.track)) score += 14;

  if (payload.userType === "student" && item.name.includes("校园")) score += 8;
  if (payload.userType === "worker" && (item.name.includes("通勤") || item.name.includes("办公"))) score += 6;

  return score;
}

function buildReason(payload, item) {
  const reasons = [];

  if (payload.specificSkill) reasons.push("你的具体技能和这个方向匹配");
  if (!payload.acceptCamera && !item.cameraRequired) reasons.push("不需要出镜");
  if (payload.skillLevel === "none" && item.skillNeed === "none") reasons.push("启动门槛低");
  if (payload.riskLevel === "low" && item.riskLevel === "low") reasons.push("风险更可控");
  if (payload.acceptSales && item.salesRequired) reasons.push("适合通过沟通拿到结果");
  if (payload.dailyTime <= 90) reasons.push("适合碎片化执行");

  return `推荐你先试 ${item.name}，因为${reasons.slice(0, 3).join("、")}。`;
}

function getUnrecommended(payload) {
  const items = [];

  if (!payload.acceptCamera) {
    items.push({
      code: "live_stream",
      name: "强出镜直播带货",
      reason: "当前不接受出镜，直播型方向不适合作为首选。"
    });
  }

  if (payload.riskLevel === "low") {
    items.push({
      code: "high_inventory",
      name: "高库存囤货项目",
      reason: "你当前风险偏好较低，不适合先做高库存和高垫资项目。"
    });
  }

  return items;
}

function recommendSidejobs(payload) {
  const scored = sidejobs
    .map((item) => ({
      ...item,
      score: scoreSidejob(payload, item)
    }))
    .sort((a, b) => b.score - a.score);

  const selectedTracks = new Set();
  const recommendations = [];

  for (const item of scored) {
    if (selectedTracks.has(item.track)) continue;
    selectedTracks.add(item.track);
    recommendations.push({
      code: item.code,
      name: item.name,
      score: item.score,
      reason: buildReason(payload, item),
      track: item.track,
      category: item.category
    });
    if (recommendations.length === 3) break;
  }

  return {
    recommendations,
    unrecommended: getUnrecommended(payload),
    trackScoreBoard: trackConfigs.map((item) => ({
      track: item.track,
      score: scoreTrack(payload, item.track)
    }))
  };
}

module.exports = {
  recommendSidejobs
};
