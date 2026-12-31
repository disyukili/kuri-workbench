export interface ToolDefinition {
  id: string;
  name: string;
  shortDesc: string;
  badge?: string;
  keywords: string[];
  icon: 'kotoba' | 'gift' | 'wrench';
}

export const TOOL_REGISTRY: ToolDefinition[] = [
  {
    id: 'kotoba',
    name: '言葉で遊べ',
    shortDesc: '无限随机 4 假名日语猜词，支持清浊音与同行同段提示。',
    keywords: ['kotoba', 'kotobade', 'asobe', 'asobou', '言葉で遊べ', '言葉で遊ぼう', '日语', '假名', 'wordle', '猜词'],
    icon: 'kotoba',
  },
  {
    id: 'majsoul/codes',
    name: '雀魂礼包码',
    shortDesc: '自动巡检赛事与活动兑换码，支持一键复制与有效期提醒。',
    keywords: ['雀魂', 'majsoul', '礼包码', '兑换码', '礼品码', '四象战', '比赛', '小黑盒'],
    icon: 'gift',
  },
  {
    id: 'mad/codes',
    name: 'M.A.D.礼包码',
    shortDesc: '自动巡检极乐事件簿官方福利兑换码，支持一键复制与有效期提醒。',
    keywords: ['mad', '极乐事件簿', '礼包码', '兑换码', '福利', 'gamekee'],
    icon: 'gift',
  },
];
