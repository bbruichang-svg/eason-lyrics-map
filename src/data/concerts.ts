// 陈奕迅演唱会城市数据（独立数据集，按城市去重）。
//
// 来源：用户提供的《陈奕迅个人演唱会全记录》Excel（4 个 sheet）。
// 解析脚本见 .claude/plans/concert-data/。每条 = 一个城市，聚合该城所有场次：
//   shows      场次数（去重后真实场次）
//   tours      去过的巡演列表（按首次出现顺序）
//   venues     场馆列表（去重）
//   firstShow / lastShow  日期（YYYY/M/D）
//   lat / lng  城市级经纬度（用于地图落点；场馆级精度未保留）
//
// 与 locations.ts 并行：互不依赖，地图可单独开关"演唱会层"或后续合并。
// 经纬度来自公开城市坐标（WGS84 近似），精度到城市级，足够地球落点。

export interface ConcertCity {
  id: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  shows: number;
  tours: string[];
  venues: string[];
  firstShow: string;
  lastShow: string;
  // Distinct decades (e.g. [1990, 2000, 2010, 2020] for 香港) this city had
  // shows in, derived from firstShow/lastShow range overlap. Powers the
  // decade-filtered concert layer on the globe.
  decadesActive: number[];
}

function slug(city: string): string {
  // 城市名用拼音 slug（与 locations.ts 的 slug() 一致风格）；简单音译 fallback。
  return city.replace(/\s+/g, '-').toLowerCase();
}

// Distinct decades spanned by [firstShow, lastShow] (range overlap, not
// firstShow-only — 香港 1999-2023 should appear in 90s/00s/10s/20s).
function decadesInRange(firstShow: string, lastShow: string): number[] {
  const start = Number(firstShow.split('/')[0]);
  const end = Number(lastShow.split('/')[0]);
  const out: number[] = [];
  for (let y = start; y <= end; y++) {
    const d = Math.floor(y / 10) * 10;
    if (!out.includes(d)) out.push(d);
  }
  return out;
}

// 城市经纬度表（WGS84 近似，城市中心点）。国内/海外常见城市手填。
const COORDS: Record<string, { lat: number; lng: number; country: string }> = {
  // 中国内地
  '北京': { lat: 39.9042, lng: 116.4074, country: '中国' },
  '上海': { lat: 31.2304, lng: 121.4737, country: '中国' },
  '广州': { lat: 23.1291, lng: 113.2644, country: '中国' },
  '深圳': { lat: 22.5431, lng: 114.0579, country: '中国' },
  '成都': { lat: 30.5728, lng: 104.0668, country: '中国' },
  '杭州': { lat: 30.2741, lng: 120.1551, country: '中国' },
  '宁波': { lat: 29.8683, lng: 121.5440, country: '中国' },
  '佛山': { lat: 23.0218, lng: 113.1219, country: '中国' },
  '厦门': { lat: 24.4798, lng: 118.0894, country: '中国' },
  '合肥': { lat: 31.8206, lng: 117.2272, country: '中国' },
  '武汉': { lat: 30.5928, lng: 114.3055, country: '中国' },
  '泉州': { lat: 24.8741, lng: 118.6757, country: '中国' },
  '南京': { lat: 32.0603, lng: 118.7969, country: '中国' },
  '苏州': { lat: 31.2989, lng: 120.5853, country: '中国' },
  '西安': { lat: 34.3416, lng: 108.9398, country: '中国' },
  '天津': { lat: 39.3434, lng: 117.3616, country: '中国' },
  '重庆': { lat: 29.5630, lng: 106.5516, country: '中国' },
  '海口': { lat: 20.0440, lng: 110.1990, country: '中国' },
  '昆明': { lat: 25.0389, lng: 102.7183, country: '中国' },
  '贵阳': { lat: 26.6470, lng: 106.6302, country: '中国' },
  '福州': { lat: 26.0745, lng: 119.2965, country: '中国' },
  '郑州': { lat: 34.7466, lng: 113.6253, country: '中国' },
  '南宁': { lat: 22.8170, lng: 108.3665, country: '中国' },
  '温州': { lat: 27.9938, lng: 120.6993, country: '中国' },
  '常州': { lat: 31.8106, lng: 119.9740, country: '中国' },
  '长沙': { lat: 28.2282, lng: 112.9388, country: '中国' },
  '济南': { lat: 36.6512, lng: 117.1201, country: '中国' },
  '沈阳': { lat: 41.8057, lng: 123.4315, country: '中国' },
  '大连': { lat: 38.9140, lng: 121.6147, country: '中国' },
  '青岛': { lat: 36.0671, lng: 120.3826, country: '中国' },
  '绵阳': { lat: 31.4677, lng: 104.6796, country: '中国' },
  '自贡': { lat: 29.3390, lng: 104.7784, country: '中国' },
  '达州': { lat: 31.2090, lng: 107.4682, country: '中国' },
  '南昌': { lat: 28.6820, lng: 115.8579, country: '中国' },
  '江阴': { lat: 31.9196, lng: 120.2850, country: '中国' },
  '哈尔滨': { lat: 45.8038, lng: 126.5350, country: '中国' },
  '南通': { lat: 32.0162, lng: 120.8643, country: '中国' },
  '柳州': { lat: 24.3261, lng: 109.4118, country: '中国' },
  '洛阳': { lat: 34.6197, lng: 112.4540, country: '中国' },
  '丽水': { lat: 28.4517, lng: 119.9229, country: '中国' },
  '遵义': { lat: 27.6866, lng: 106.8805, country: '中国' },
  '太原': { lat: 37.8706, lng: 112.5489, country: '中国' },
  '徐州': { lat: 34.2058, lng: 117.2839, country: '中国' },
  '呼和浩特': { lat: 40.8426, lng: 111.7511, country: '中国' },
  '惠州': { lat: 23.1116, lng: 114.4162, country: '中国' },
  '湛江': { lat: 21.2706, lng: 110.3594, country: '中国' },
  '湖州': { lat: 30.8949, lng: 120.0848, country: '中国' },
  '长春': { lat: 43.8868, lng: 125.3245, country: '中国' },
  '石家庄': { lat: 38.0428, lng: 114.5149, country: '中国' },
  '嘉兴': { lat: 30.7522, lng: 120.7555, country: '中国' },
  '中山': { lat: 22.5170, lng: 113.3927, country: '中国' },
  // 港澳台
  '香港': { lat: 22.3193, lng: 114.1694, country: '中国香港' },
  '澳门': { lat: 22.1987, lng: 113.5439, country: '中国澳门' },
  '台北': { lat: 25.0330, lng: 121.5654, country: '台湾' },
  '高雄': { lat: 22.6273, lng: 120.3014, country: '台湾' },
  '台中': { lat: 24.1477, lng: 120.6736, country: '台湾' },
  '新北': { lat: 25.0120, lng: 121.4653, country: '台湾' },
  // 海外
  '吉隆坡': { lat: 3.1390, lng: 101.6869, country: '马来西亚' },
  '槟城': { lat: 5.4141, lng: 100.3288, country: '马来西亚' },
  '新加坡': { lat: 1.3521, lng: 103.8198, country: '新加坡' },
  '曼谷': { lat: 13.7563, lng: 100.5018, country: '泰国' },
  '横滨': { lat: 35.4437, lng: 139.6380, country: '日本' },
  '伦敦': { lat: 51.5074, lng: -0.1278, country: '英国' },
  '悉尼': { lat: -33.8688, lng: 151.2093, country: '澳大利亚' },
  '墨尔本': { lat: -37.8136, lng: 144.9631, country: '澳大利亚' },
  '珀斯': { lat: -31.9505, lng: 115.8605, country: '澳大利亚' },
  '奥克兰': { lat: -36.8485, lng: 174.7633, country: '新西兰' },
  '拉斯维加斯': { lat: 36.1699, lng: -115.1398, country: '美国' },
  '纽约': { lat: 40.7128, lng: -74.0060, country: '美国' },
  '旧金山': { lat: 37.7749, lng: -122.4194, country: '美国' },
  '圣荷西': { lat: 37.3382, lng: -121.8863, country: '美国' },
  '芝加哥': { lat: 41.8781, lng: -87.6298, country: '美国' },
  '安纳海姆': { lat: 33.8366, lng: -117.9143, country: '美国' },
  '多伦多': { lat: 43.6532, lng: -79.3832, country: '加拿大' },
  '温哥华': { lat: 49.2827, lng: -123.1207, country: '加拿大' },
  '蒙特利尔': { lat: 45.5017, lng: -73.5673, country: '加拿大' },
  '卡加利': { lat: 51.0447, lng: -114.0719, country: '加拿大' },
};

// 解析后的城市聚合（来源 concerts.json，按场次降序）。
const RAW: Array<[string, number, string[], string[], string, string]> = [
  ['香港', 97, ['Big Live 陈奕迅大个唱99', '"The Easy Ride" 演唱会', '"Third Encounter" 演唱会', '"Get A Life" 演唱会', '"Eason\'s Moving On Stage" 世界巡回演唱会', '"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['红磡体育馆', '亚洲国际博览馆'], '1999/10/10', '2023/1/8'],
  ['澳门', 20, ['"DUO" 世界巡回演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"ANOTHER EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['金光综艺馆', '澳门奥体中心运动场', '银河综艺馆'], '2010/12/11', '2025/8/9'],
  ['台北', 18, ['"Eason\'s Moving On Stage" 世界巡回演唱会', '"DUO" 世界巡回演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"ANOTHER EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['中山足球场', '台北小巨蛋'], '2008/2/2', '2023/7/23'],
  ['北京', 13, ['"Eason\'s Moving On Stage" 世界巡回演唱会', '"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"ANOTHER EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['工人体育场', '北京工人体育场', '五棵松体育馆', '国家体育场(鸟巢)', '华熙LIVE·五棵松'], '2008/9/28', '2025/7/20'],
  ['上海', 12, ['陈奕迅上海演唱会2006', '"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"ANOTHER EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['上海大舞台', '虹口足球场', '梅赛德斯-奔驰文化中心', '上海体育场'], '2006/12/25', '2023/11/19'],
  ['杭州', 12, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['杭州奥体中心体育馆', '黄龙体育中心体育场'], '2010/9/4', '2024/9/8'],
  ['宁波', 12, ['"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['宁波奥体中心体育馆', '富邦体育场'], '2014/5/24', '2024/11/16'],
  ['深圳', 11, ['"Eason\'s Moving On Stage" 世界巡回演唱会', '"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['深圳体育场', '深圳湾体育中心"春茧"体育场', '深圳湾体育中心"春茧"体育馆'], '2008/11/15', '2024/6/1'],
  ['吉隆坡', 10, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"ANOTHER EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会', 'Big Live 陈奕迅大个唱99'], ['Sunway Lagoon Surf Beach', '云顶云星剧场', '亚通体育馆', '武吉加里尔国家体育场', '默迪卡体育场'], '1999/12/4', '2024/6/29'],
  ['成都', 10, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['东安湖体育公园多功能体育馆', '成都市体育中心体育场'], '2010/7/24', '2024/7/20'],
  ['广州', 9, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"ANOTHER EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会', '陈奕迅欧洲演唱会2010', 'Big Live 陈奕迅大个唱99'], ['天河体育场', '宝能广州国际体育演艺中心', '广州体育馆', '广州国际体育演艺中心', '广州大学城体育中心体育场'], '1999/12/31', '2024/10/12'],
  ['佛山', 9, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['佛山世纪莲体育场', '佛山国际运动文化演艺中心'], '2010/9/11', '2024/9/28'],
  ['悉尼', 9, ['"Eason\'s Moving On Stage" 世界巡回演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['Qantas Credit Union Arena', 'Qudos Bank Arena', 'Sydney Entertainment Centre'], '2008/4/18', '2023/5/8'],
  ['厦门', 9, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['厦门体育中心体育场', '厦门市体育中心体育场', '海峡大剧院'], '2010/5/8', '2024/12/14'],
  ['合肥', 9, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['合肥奥体中心体育场', '合肥少荃体育中心体育馆'], '2010/7/3', '2024/10/19'],
  ['武汉', 8, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会'], ['光谷国际网球中心', '武汉体育中心体育场', '武汉体育中心体育场(沌口)'], '2010/5/29', '2014/11/22'],
  ['泉州', 8, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会'], ['晋江市第二体育中心体育馆', '泉州海峡体育中心体育场'], '2010/6/5', '2014/10/25'],
  ['南京', 8, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会'], ['南京奥体中心体育场', '南京青奥体育公园体育馆'], '2010/6/26', '2014/11/29'],
  ['苏州', 8, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会'], ['苏州体育中心体育场', '苏州奥体中心体育馆'], '2010/7/10', '2014/12/6'],
  ['伦敦', 7, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['O2体育馆', '皇家阿尔伯特音乐厅'], '2010/4/24', '2023/3/15'],
  ['西安', 7, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会'], ['西安奥体中心体育馆', '陕西省体育场'], '2010/5/15', '2014/11/1'],
  ['横滨', 6, ['"FEAR AND DREAMS" 世界巡回演唱会'], ['K-Arena横滨'], '2023/11/25', '2023/11/27'],
  ['拉斯维加斯', 5, ['"Eason\'s Moving On Stage" 世界巡回演唱会', '"DUO" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['MGM Grand Garden Arena', 'The AXIS at Planet Hollywood', 'Theatre for the Performing Arts'], '2008/5/2', '2023/4/1'],
  ['新加坡', 5, ['"Eason\'s Moving On Stage" 世界巡回演唱会', '"DUO" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['Event Plaza at Marina Bay Sands', '新加坡室内体育馆'], '2008/7/26', '2023/3/18'],
  ['天津', 4, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['天津奥体中心体育场', '天津奥林匹克中心体育场'], '2010/9/18', '2024/6/22'],
  ['重庆', 4, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['重庆奥体中心体育场', '重庆市奥体中心体育场'], '2010/10/16', '2024/9/21'],
  ['多伦多', 4, ['"Eason\'s Moving On Stage" 世界巡回演唱会', '"DUO" 世界巡回演唱会', '"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['Air Canada Center', 'Hershey Centre', 'Ricoh Coliseum', '丰业银行中心'], '2008/3/14', '2023/3/25'],
  ['海口', 4, ['"FEAR AND DREAMS" 世界巡回演唱会'], ['海口五源河体育馆'], '2024/12/14', '2024/12/17'],
  ['纽约', 3, ['"Eason\'s Moving On Stage" 世界巡回演唱会', '"DUO" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['Mohegan Sun Arena', 'The Theater at Madison Square Garden', '巴克莱中心'], '2008/5/10', '2023/4/8'],
  ['昆明', 3, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会'], ['拓东体育场'], '2010/7/17', '2014/10/18'],
  ['贵阳', 3, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会'], ['贵阳市奥体中心体育场', '贵阳市新体育场'], '2010/7/31', '2014/11/8'],
  ['温哥华', 3, ['"Eason\'s Moving On Stage" 世界巡回演唱会', '"DUO" 世界巡回演唱会', '"EASON\'s LIFE" 世界巡回演唱会'], ['Rogers Arena', '太平洋体育馆', '道奇剧院'], '2008/3/8', '2014/5/16'],
  ['高雄', 3, ['"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['高雄巨蛋'], '2014/9/6', '2023/7/30'],
  ['福州', 3, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会'], ['福州海峡奥体中心体育场', '福建省体育中心体育场'], '2010/6/12', '2014/10/11'],
  ['郑州', 3, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会'], ['河南省体育中心体育场', '航海体育场'], '2010/7/24', '2014/11/15'],
  ['南宁', 3, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会', '"EASON\'s LIFE" 世界巡回演唱会'], ['广西体育中心体育场'], '2010/8/7', '2014/12/13'],
  ['墨尔本', 2, ['"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['Palladium at Crown', '墨尔本会展中心'], '2014/5/4', '2023/5/11'],
  ['旧金山', 2, ['"Eason\'s Moving On Stage" 世界巡回演唱会', '"DUO" 世界巡回演唱会'], ['Nob Hill Masonic Center', '大通银行中心'], '2008/5/7', '2010/4/16'],
  ['奥克兰', 2, ['"EASON\'s LIFE" 世界巡回演唱会', '"FEAR AND DREAMS" 世界巡回演唱会'], ['Trusts Stadium', 'Vector Arena'], '2014/5/10', '2023/6/4'],
  ['温州', 2, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会'], ['温州体育中心体育场'], '2010/6/19', '2011/12/3'],
  ['常州', 2, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会'], ['常州奥体中心体育场'], '2010/7/4', '2011/11/5'],
  ['长沙', 2, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会'], ['贺龙体育中心体育场'], '2010/7/25', '2011/11/12'],
  ['济南', 2, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会'], ['济南奥体中心体育场'], '2010/8/14', '2011/11/26'],
  ['圣荷西', 2, ['"Eason\'s Moving On Stage" 世界巡回演唱会', '"DUO" 世界巡回演唱会'], ['San Jose State Event Center'], '2008/5/9', '2010/4/23'],
  ['沈阳', 2, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会'], ['沈阳奥体中心体育场'], '2010/8/21', '2011/11/19'],
  ['大连', 2, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会'], ['大连体育中心体育馆'], '2010/9/25', '2011/12/10'],
  ['青岛', 2, ['"DUO" 世界巡回演唱会', '"Feel Free! Feel Music!" 演唱会'], ['国信体育中心体育场', '青岛国信体育中心体育场'], '2010/10/2', '2011/12/17'],
  ['珀斯', 1, ['"EASON\'s LIFE" 世界巡回演唱会'], ['Challenge Stadium'], '2014/5/7', '2014/5/7'],
  ['台中', 1, ['"FEAR AND DREAMS" 世界巡回演唱会'], ['国立台湾大学综合体育馆'], '2023/8/12', '2023/8/12'],
  ['新北', 1, ['"FEAR AND DREAMS" 世界巡回演唱会'], ['板桥第一体育场'], '2023/8/5', '2023/8/5'],
  ['绵阳', 1, ['"Feel Free! Feel Music!" 演唱会'], ['绵阳南河体育中心体育场'], '2011/11/6', '2011/11/6'],
  ['曼谷', 1, ['"DUO" 世界巡回演唱会'], ['中央商业中心'], '2010/4/30', '2010/4/30'],
  ['槟城', 1, ['"DUO" 世界巡回演唱会'], ['Penang International Sports Arena'], '2010/5/1', '2010/5/1'],
  ['自贡', 1, ['"Feel Free! Feel Music!" 演唱会'], ['南湖体育中心体育场'], '2011/11/4', '2011/11/4'],
  ['达州', 1, ['"Feel Free! Feel Music!" 演唱会'], ['达州市体育中心体育场'], '2011/11/9', '2011/11/9'],
  ['南昌', 1, ['"Feel Free! Feel Music!" 演唱会'], ['江西省奥体中心体育场'], '2011/11/20', '2011/11/20'],
  ['江阴', 1, ['"Feel Free! Feel Music!" 演唱会'], ['江阴市体育中心体育场'], '2011/12/4', '2011/12/4'],
  ['哈尔滨', 1, ['"Feel Free! Feel Music!" 演唱会'], ['哈尔滨国际会展中心体育场'], '2011/12/24', '2011/12/24'],
  ['南通', 1, ['"Feel Free! Feel Music!" 演唱会'], ['南通市体育会展中心体育场'], '2011/12/7', '2011/12/7'],
  ['柳州', 1, ['"Feel Free! Feel Music!" 演唱会'], ['柳州体育中心体育场'], '2011/12/14', '2011/12/14'],
  ['洛阳', 1, ['"Feel Free! Feel Music!" 演唱会'], ['洛阳新区体育场'], '2011/12/28', '2011/12/28'],
  ['丽水', 1, ['"Feel Free! Feel Music!" 演唱会'], ['丽水市体育场'], '2011/12/31', '2011/12/31'],
  ['遵义', 1, ['"Feel Free! Feel Music!" 演唱会'], ['汇川体育场'], '2011/11/27', '2011/11/27'],
  ['太原', 1, ['"Feel Free! Feel Music!" 演唱会'], ['山西体育中心红灯笼体育场'], '2011/12/17', '2011/12/17'],
  ['徐州', 1, ['"Feel Free! Feel Music!" 演唱会'], ['徐州奥体中心体育场'], '2011/12/21', '2011/12/21'],
  ['呼和浩特', 1, ['"Feel Free! Feel Music!" 演唱会'], ['呼和浩特体育场'], '2011/12/3', '2011/12/3'],
  ['惠州', 1, ['"Feel Free! Feel Music!" 演唱会'], ['惠州奥林匹克体育场'], '2011/12/24', '2011/12/24'],
  ['湛江', 1, ['"Feel Free! Feel Music!" 演唱会'], ['湛江体育中心体育场'], '2011/12/10', '2011/12/10'],
  ['湖州', 1, ['"Feel Free! Feel Music!" 演唱会'], ['德清体育中心体育场'], '2011/12/17', '2011/12/17'],
  ['长春', 1, ['"Feel Free! Feel Music!" 演唱会'], ['长春经济技术开发区体育场'], '2011/12/10', '2011/12/10'],
  ['石家庄', 1, ['"Feel Free! Feel Music!" 演唱会'], ['裕彤国际体育场'], '2011/12/24', '2011/12/24'],
  ['嘉兴', 1, ['"Feel Free! Feel Music!" 演唱会'], ['嘉兴市体育中心体育场'], '2011/12/3', '2011/12/3'],
  ['中山', 1, ['"Feel Free! Feel Music!" 演唱会'], ['中山市兴中体育场'], '2011/12/17', '2011/12/17'],
  ['蒙特利尔', 1, ['"EASON\'s LIFE" 世界巡回演唱会'], ['Bell Center'], '2014/5/9', '2014/5/9'],
  ['卡加利', 1, ['"EASON\'s LIFE" 世界巡回演唱会'], ['Stampede Corral'], '2014/5/12', '2014/5/12'],
  ['芝加哥', 1, ['"FEAR AND DREAMS" 世界巡回演唱会'], ['联合中心'], '2023/3/28', '2023/3/28'],
  ['安纳海姆', 1, ['"FEAR AND DREAMS" 世界巡回演唱会'], ['本田中心'], '2023/4/5', '2023/4/5'],
];

export const CONCERT_CITIES: ConcertCity[] = RAW.map(([city, shows, tours, venues, firstShow, lastShow]) => {
  const coord = COORDS[city];
  // Fail loud at module load if a RAW city isn't in COORDS — otherwise it
  // would silently land at Null Island (0,0) on the globe with no signal.
  if (!coord) throw new Error(`[concerts] missing coords for city: ${city}`);
  return {
    id: slug(city),
    city,
    country: coord.country,
    lat: coord.lat,
    lng: coord.lng,
    shows,
    tours,
    venues,
    firstShow,
    lastShow,
    decadesActive: decadesInRange(firstShow, lastShow),
  };
});

export const getConcertCityById = (id: string): ConcertCity | undefined =>
  CONCERT_CITIES.find((c) => c.id === id);

// 统计
// NOTE: /concerts page metadata (src/app/concerts/page.tsx) hardcodes these
// numbers for SEO stability. Update both when the dataset changes.
export const CONCERT_STATS = {
  totalShows: CONCERT_CITIES.reduce((s, c) => s + c.shows, 0),
  cities: CONCERT_CITIES.length,
  tours: [...new Set(CONCERT_CITIES.flatMap((c) => c.tours))].length,
  yearRange: (() => {
    const years = CONCERT_CITIES.flatMap((c) => [
      Number(c.firstShow.split('/')[0]),
      Number(c.lastShow.split('/')[0]),
    ]);
    return [Math.min(...years), Math.max(...years)] as const;
  })(),
};

// 里程碑（第 100/200/300/400/474 场）
export const CONCERT_MILESTONES = [
  { number: 100,  date: '2010/9/29',  tour: '"DUO" 世界巡回演唱会',           city: '北京', venue: '工人体育场' },
  { number: 200,  date: '2014/3/28',  tour: "\"EASON's LIFE\" 世界巡回演唱会",   city: '伦敦', venue: 'O2体育馆' },
  { number: 300,  date: '2022/12/18', tour: '"FEAR AND DREAMS" 世界巡回演唱会', city: '香港', venue: '红磡体育馆' },
  { number: 400,  date: '2024/8/31',  tour: '"FEAR AND DREAMS" 世界巡回演唱会', city: '大连', venue: '大连体育中心体育馆' },
  { number: 474,  date: '2025/8/10',  tour: '"FEAR AND DREAMS" 世界巡回演唱会', city: '澳门', venue: '银河综艺馆' },
] as const;

// 巡演概览
export const CONCERT_TOURS: Array<{ name: string; years: string; shows: number; cities: number }> = [
  { name: 'Big Live 陈奕迅大个唱99', years: '1999', shows: 4, cities: 1 },
  { name: '"The Easy Ride" 演唱会', years: '2001', shows: 9, cities: 1 },
  { name: '"Third Encounter" 演唱会', years: '2003-2006', shows: 12, cities: 5 },
  { name: '"Get A Life" 演唱会', years: '2006', shows: 10, cities: 3 },
  { name: '"Eason\'s Moving On Stage" 世界巡回演唱会', years: '2007-2009', shows: 44, cities: 18 },
  { name: '陈奕迅上海演唱会2006', years: '2006', shows: 3, cities: 1 },
  { name: '"Feel Free! Feel Music!" 演唱会', years: '2011-2012', shows: 58, cities: 30 },
  { name: '"DUO" 世界巡回演唱会', years: '2010-2012', shows: 77, cities: 36 },
  { name: '"EASON\'s LIFE" 世界巡回演唱会', years: '2013-2016', shows: 82, cities: 33 },
  { name: '"ANOTHER EASON\'s LIFE" 世界巡回演唱会', years: '2015-2016', shows: 41, cities: 32 },
  { name: '"FEAR AND DREAMS" 世界巡回演唱会', years: '2022-2025', shows: 73, cities: 35 },
  { name: '陈奕迅欧洲演唱会2010', years: '2010', shows: 1, cities: 1 },
];
