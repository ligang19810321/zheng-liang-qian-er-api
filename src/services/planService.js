const { buildTaskList } = require("../data/planTemplates");
const { getSidejobByCode } = require("../data/sidejobs");

function getPlanTemplate(code) {
  const sidejob = getSidejobByCode(code);
  if (!sidejob) return [];
  return buildTaskList(sidejob.track, sidejob.name);
}

function buildAdvice(status, currentDay, totalDays) {
  if (status === "blocked") {
    return "先把任务缩到 15 分钟内能完成的动作，再继续推进。";
  }
  if (status === "skipped") {
    return "跳过不是中断，今天先补 1 个最小动作，避免整周停住。";
  }
  if (currentDay >= totalDays) {
    return "本周计划已完成，进入复盘并决定是继续深挖还是切换方向。";
  }
  return `继续推进第 ${currentDay + 1} 天任务，保持当天只做一个关键动作。`;
}

module.exports = {
  getPlanTemplate,
  buildAdvice
};
