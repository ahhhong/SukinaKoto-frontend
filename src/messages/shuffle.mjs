const UINT32_RANGE = 0x100000000
const DEFAULT_LANE_COUNT = 5
const MIN_CONCURRENT_LANES = 3
const MAX_CONCURRENT_LANES = 4

// 优先使用 Web Crypto 密码学安全随机源获取真随机数，回退至 Math.random。
export function cryptoRandom() {
  const webCrypto = (typeof window !== 'undefined' && window.crypto) ||
    (typeof global !== 'undefined' && global.crypto)
  if (webCrypto?.getRandomValues) {
    const buffer = new Uint32Array(1)
    webCrypto.getRandomValues(buffer)
    return buffer[0] / UINT32_RANGE
  }
  return Math.random()
}

function shuffleIds(ids, random) {
  const result = [...ids]
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    ;[result[index], result[other]] = [result[other], result[index]]
  }
  return result
}

function collectActiveState(active, byId) {
  const activeIds = new Set()
  const activeContents = new Set()
  for (const item of active) {
    if (!item) continue
    if (typeof item === 'object') {
      activeIds.add(item.id)
      if (typeof item.content === 'string') activeContents.add(item.content)
      continue
    }
    activeIds.add(item)
    const matched = byId.get(item)
    if (matched && typeof matched.content === 'string') activeContents.add(matched.content)
  }
  return { activeIds, activeContents }
}

function insertAddedIds(byId, knownIds, bag, random) {
  for (const id of byId.keys()) {
    if (knownIds.has(id)) continue
    const position = Math.floor(random() * (bag.length + 1))
    bag.splice(position, 0, id)
  }
}

// 按轮次真随机抽取留言：每轮播完所有留言后再开启下一轮，同时排除当前仍在屏幕上的弹幕。
export function createMessagePicker(random = cryptoRandom) {
  let bag = []
  let knownIds = new Set()
  let previousId

  function syncMessages(messages) {
    if (!messages.length) {
      bag = []
      knownIds = new Set()
      return new Map()
    }
    const byId = new Map(messages.map(message => [message.id, message]))
    bag = bag.filter(id => byId.has(id))
    if (knownIds.size > 0 && bag.length > 0) insertAddedIds(byId, knownIds, bag, random)
    knownIds = new Set(byId.keys())
    return byId
  }

  function refill(byId) {
    bag = shuffleIds([...byId.keys()], random)
    if (bag.length > 1 && bag[bag.length - 1] === previousId) {
      const swapIndex = Math.floor(random() * (bag.length - 1))
      ;[bag[swapIndex], bag[bag.length - 1]] = [bag[bag.length - 1], bag[swapIndex]]
    }
  }

  function pick(messages, active = []) {
    const byId = syncMessages(messages)
    if (!byId.size) return null

    const { activeIds, activeContents } = collectActiveState(active, byId)
    if (!bag.length) refill(byId)

    let fallbackIndex = -1
    let chosenIndex = -1
    for (let index = bag.length - 1; index >= 0; index--) {
      const candidate = byId.get(bag[index])
      if (!candidate || activeIds.has(candidate.id)) continue
      if (typeof candidate.content === 'string' && activeContents.has(candidate.content)) continue
      if (candidate.id !== previousId) {
        chosenIndex = index
        break
      }
      if (fallbackIndex < 0) fallbackIndex = index
    }

    const targetIndex = chosenIndex >= 0 ? chosenIndex : fallbackIndex
    if (targetIndex < 0) return null

    const [pickedId] = bag.splice(targetIndex, 1)
    previousId = pickedId
    return byId.get(pickedId)
  }

  // 新提交留言直接上屏时标记为本轮已展示，避免本轮内重复抽取。
  pick.mark = (id, messages = []) => {
    const byId = syncMessages(messages)
    if (!byId.has(id)) return
    if (!bag.length) refill(byId)
    const index = bag.indexOf(id)
    if (index >= 0) bag.splice(index, 1)
    previousId = id
  }

  return pick
}

// 从当前空闲轨道中等概率随机选择一条轨道。
export function pickFreeLane(lanes, random = cryptoRandom) {
  const free = []
  for (let index = 0; index < lanes.length; index++) {
    if (!lanes[index]) free.push(index)
  }
  if (!free.length) return -1
  return free[Math.floor(random() * free.length)]
}

// 预留空闲轨道与场外留言，使后续弹幕的轨道切换和出场顺序保持真随机。
export function computeActiveTarget(total, laneCount = DEFAULT_LANE_COUNT, random = cryptoRandom) {
  if (total <= 0 || laneCount <= 0) return 0
  if (total <= 2) return Math.min(total, laneCount)
  const cap = Math.min(laneCount - 1, total - 1, MAX_CONCURRENT_LANES)
  const min = Math.min(MIN_CONCURRENT_LANES, cap)
  return min + Math.floor(random() * (cap - min + 1))
}
