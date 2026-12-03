export interface Song {
  id: string;
  name: string;
  artist: string;
  year: number;
  lyric?: string;
}

export interface Location {
  id: string;
  name: string;
  lat: number;
  lng: number;
  country: string;
  city: string;
  description: string;
  cover: string;
  songs: Song[];
  checkinCount: number;
  isHot?: boolean;
  tour?: { venue: string; period: string; shows: number };
}

function slug(name: string): string {
  return name.replace(/\s+/g, '-').toLowerCase();
}

// Deterministic stand-in for checkin counts so SSR/CSR and refreshes produce
// stable values (Math.random at module load would diverge server vs client).
// Real counts come from Supabase where available (see /place/[id]).
function deterministicCount(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return 50 + (h % 500);
}

const LYRIC_LOCATIONS: Omit<Location, 'id' | 'cover' | 'checkinCount' | 'description' | 'songs'>[] = [
  // 中国内地
  { name: '恒山', lat: 39.6736, lng: 113.764, country: '中国', city: '山西' },
  { name: '天山', lat: 41.969, lng: 80.771, country: '中国', city: '新疆' },
  { name: '北京', lat: 39.9042, lng: 116.4074, country: '中国', city: '北京' },
  { name: '丝路', lat: 40.14, lng: 94.66, country: '中国', city: '甘肃敦煌' },
  { name: '龙脊', lat: 25.75, lng: 110.02, country: '中国', city: '广西' },
  { name: '广州', lat: 23.1291, lng: 113.2644, country: '中国', city: '广州' },
  { name: '中英谈判', lat: 39.904, lng: 116.388, country: '中国', city: '北京' },
  // 香港
  { name: '狮子山', lat: 22.357, lng: 114.186, country: '中国香港', city: '香港' },
  { name: '香江', lat: 22.3193, lng: 114.1694, country: '中国香港', city: '香港' },
  { name: '时代广场', lat: 22.2784, lng: 114.1825, country: '中国香港', city: '香港' },
  { name: '香港', lat: 22.3193, lng: 114.1694, country: '中国香港', city: '香港' },
  { name: '深湾', lat: 22.247, lng: 114.158, country: '中国香港', city: '香港' },
  { name: '中区', lat: 22.279, lng: 114.157, country: '中国香港', city: '香港' },
  { name: '东涌', lat: 22.289, lng: 113.938, country: '中国香港', city: '香港' },
  { name: '摩天轮', lat: 22.2908, lng: 114.1721, country: '中国香港', city: '香港' },
  { name: '迪士尼乐园', lat: 22.315, lng: 114.043, country: '中国香港', city: '香港' },
  { name: '尖沙咀', lat: 22.297, lng: 114.172, country: '中国香港', city: '香港' },
  { name: '大屿山', lat: 22.262, lng: 113.942, country: '中国香港', city: '香港' },
  { name: '长洲', lat: 22.209, lng: 114.027, country: '中国香港', city: '香港' },
  { name: '大澳', lat: 22.254, lng: 113.86, country: '中国香港', city: '香港' },
  // 澳门
  { name: '澳门', lat: 22.1987, lng: 113.5439, country: '中国澳门', city: '澳门' },
  // 台湾
  { name: '台北', lat: 25.033, lng: 121.5654, country: '台湾', city: '台北' },
  { name: '通化街', lat: 25.033, lng: 121.565, country: '台湾', city: '台北' },
  { name: '大安公园', lat: 25.031, lng: 121.534, country: '台湾', city: '台北' },
  // 日本
  { name: '富士山', lat: 35.3606, lng: 138.7278, country: '日本', city: '静冈' },
  { name: '东京', lat: 35.6895, lng: 139.6917, country: '日本', city: '东京' },
  { name: '横滨', lat: 35.4437, lng: 139.638, country: '日本', city: '横滨' },
  { name: '冲绳', lat: 26.2124, lng: 127.6809, country: '日本', city: '冲绳' },
  { name: '长崎', lat: 32.7503, lng: 129.8779, country: '日本', city: '长崎' },
  { name: '明治通', lat: 35.668, lng: 139.701, country: '日本', city: '东京' },
  { name: '猿乐町', lat: 35.664, lng: 139.693, country: '日本', city: '东京' },
  { name: '关西', lat: 34.693, lng: 135.502, country: '日本', city: '关西' },
  // 东南亚
  { name: '泰国沙滩', lat: 12.923, lng: 100.878, country: '泰国', city: '泰国' },
  { name: '沙巴', lat: 5.976, lng: 116.073, country: '马来西亚', city: '沙巴' },
  { name: '巴厘岛', lat: -8.4095, lng: 115.1889, country: '印尼', city: '巴厘岛' },
  // 中东
  { name: '伊朗', lat: 32.4279, lng: 53.688, country: '伊朗', city: '伊朗' },
  { name: '伊拉克', lat: 33.2232, lng: 43.6793, country: '伊拉克', city: '伊拉克' },
  { name: '波斯湾', lat: 26.0, lng: 52.0, country: '波斯湾', city: '波斯湾' },
  // 欧洲
  { name: '伦敦', lat: 51.5074, lng: -0.1278, country: '英国', city: '伦敦' },
  { name: 'Camden Town', lat: 51.541, lng: -0.143, country: '英国', city: '伦敦' },
  { name: 'Old Bond Street', lat: 51.509, lng: -0.142, country: '英国', city: '伦敦' },
  { name: '巴黎', lat: 48.8566, lng: 2.3522, country: '法国', city: '巴黎' },
  { name: '波尔多', lat: 44.8378, lng: -0.5792, country: '法国', city: '波尔多' },
  { name: '日内瓦', lat: 46.2044, lng: 6.1432, country: '瑞士', city: '日内瓦' },
  { name: '东德', lat: 52.52, lng: 13.405, country: '德国', city: '柏林' },
  { name: '东欧', lat: 52.2297, lng: 21.0122, country: '波兰', city: '华沙' },
  { name: '斯德哥尔摩', lat: 59.3293, lng: 18.0686, country: '瑞典', city: '斯德哥尔摩' },
  { name: '北欧', lat: 59.3293, lng: 18.0686, country: '瑞典', city: '斯德哥尔摩' },
  { name: '捷克', lat: 49.8175, lng: 15.473, country: '捷克', city: '捷克' },
  { name: '罗马', lat: 41.9028, lng: 12.4964, country: '意大利', city: '罗马' },
  { name: '巴塞罗那', lat: 41.3851, lng: 2.1734, country: '西班牙', city: '巴塞罗那' },
  { name: '乌拉山脉', lat: 60.0, lng: 59.0, country: '俄罗斯', city: '乌拉尔' },
  // 北美
  { name: '北美洲', lat: 45.0, lng: -100.0, country: '美国', city: '北美' },
  { name: '美国', lat: 37.0902, lng: -95.7129, country: '美国', city: '美国' },
  { name: 'Alabama', lat: 32.3182, lng: -86.9023, country: '美国', city: '阿拉巴马' },
  { name: '第五街', lat: 40.758, lng: -73.987, country: '美国', city: '纽约' },
  { name: '华尔街', lat: 40.706, lng: -74.009, country: '美国', city: '纽约' },
  { name: '纽约', lat: 40.7128, lng: -74.006, country: '美国', city: '纽约' },
  { name: '大峡谷', lat: 36.0544, lng: -112.1401, country: '美国', city: '亚利桑那' },
  { name: '洛杉矶', lat: 34.0522, lng: -118.2437, country: '美国', city: '洛杉矶' },
  { name: '荷里活', lat: 34.0928, lng: -118.3287, country: '美国', city: '洛杉矶' },
  { name: '好莱坞', lat: 34.0928, lng: -118.3287, country: '美国', city: '洛杉矶' },
  { name: 'California', lat: 36.7783, lng: -119.4179, country: '美国', city: '加州' },
  { name: '加州', lat: 36.7783, lng: -119.4179, country: '美国', city: '加州' },
  { name: '拉斯维加斯', lat: 36.1699, lng: -115.1398, country: '美国', city: '拉斯维加斯' },
  // 大洋洲
  { name: '澳洲', lat: -25.2744, lng: 133.7751, country: '澳大利亚', city: '澳洲' },
  { name: '纽西兰', lat: -40.9006, lng: 174.886, country: '新西兰', city: '新西兰' },
  // 非洲
  { name: '埃及陵墓', lat: 29.977, lng: 31.132, country: '埃及', city: '开罗' },
  { name: '肯雅', lat: -1.2864, lng: 36.8172, country: '肯尼亚', city: '内罗毕' },
  { name: '阿尔及利亚', lat: 28.0339, lng: 1.6596, country: '阿尔及利亚', city: '阿尔及利亚' },
  // 南美
  { name: '南美', lat: -22.9068, lng: -43.1729, country: '巴西', city: '里约热内卢' },
  { name: '巴西', lat: -14.235, lng: -51.9253, country: '巴西', city: '巴西' },
  { name: '秘鲁', lat: -9.19, lng: -75.015, country: '秘鲁', city: '秘鲁' },
  // 特殊
  { name: '北极', lat: 90.0, lng: 0.0, country: '北极', city: '北极' },
  { name: '赤道', lat: 0.0, lng: 0.0, country: '赤道', city: '赤道' },
  { name: '古巴', lat: 21.5218, lng: -77.7812, country: '古巴', city: '古巴' },
];

const songData: Record<string, { id: string; name: string; lyric: string }[]> = {
  '恒山': [{ id: 'xinxin-hs', name: '信心花舍', lyric: '爱令我自信如恒山' }],
  '天山': [{ id: 'xinxin-ts', name: '信心花舍', lyric: '睡莲在天山' }],
  '北京': [{ id: 'wanfo-bj', name: '万佛朝宗', lyric: '北京的一粒沙 吹进一个温暖的胡同' }],
  '丝路': [{ id: 'yqhh-sl', name: '一切还好', lyric: '其实我曾一个闯丝路' }],
  '龙脊': [{ id: 'yqhh-lj', name: '一切还好', lyric: '龙脊 放假行 唔谂公事' }],
  '广州': [{ id: 'yqhh-gz', name: '一切还好', lyric: 'from California to Guangzhou' }],
  '中英谈判': [{ id: 'buai-zytp', name: '如果这一秒钟你跟我讲你不爱我', lyric: '那次你说你很寂寞（中英谈判）' }],
  '狮子山': [{ id: 'tz-szs', name: '同舟之情', lyric: '狮子山中见证人群里 失散团聚' }],
  '香江': [{ id: 'tz-xj', name: '同舟之情', lyric: '不朽香江到处是名句 心里无惧' }],
  '时代广场': [{ id: 'hj-sdgc', name: '黄金时代', lyric: '黄金广场内分手，在时代门外再聚' }],
  '香港': [{ id: 'bali-xg', name: '八里公路', lyric: '如今香港多转变吗 大家好吗' }],
  '深湾': [{ id: 'by-sw', name: '伴游', lyric: '深湾的沙滩之中 与你晒一天太阳' }],
  '中区': [{ id: 'by-zq', name: '伴游', lyric: '中区的车声之中 与你手牵手散步' }],
  '东涌': [{ id: 'by-dc', name: '伴游', lyric: '东涌的街边摊中 与你去找小背囊' }],
  '摩天轮': [{ id: 'xf-mtl', name: '幸福摩天轮', lyric: '天荒地老流连在摩天轮 在高处凝望世界流动' }],
  '迪士尼乐园': [{ id: 'hippie-dsn', name: 'Hippie', lyric: '迪士尼里寻找快乐' }],
  '尖沙咀': [{ id: 'sym-jst', name: '随意门', lyric: '出尖沙咀令人太累' }],
  '大屿山': [{ id: 'dyldys', name: '第一类接触', lyric: 'from Alabama to Macau and Okinawa to Lantau' }],
  '长洲': [{ id: 'dylcz', name: '第一类接触', lyric: 'from California to Guangzhou and Yokohama to Cheung Chau' }],
  '大澳': [{ id: 'xgg-da', name: '新广告歌', lyric: '未共你当天探过大澳' }],
  '澳门': [{ id: 'am-1', name: '一切还好', lyric: 'from Alabama to Macau' }],
  '台北': [{ id: 'taipei', name: 'Taipei City', lyric: '新鲜的事情很多 在台北街头' }],
  '通化街': [{ id: 'gs-thj', name: '故事', lyric: '最后是一个关于在通化街寻找美食的故事' }],
  '大安公园': [{ id: 'swt-dagy', name: 'Shall We Talk（国语版）', lyric: '宁愿在大安公园捉迷藏' }],
  '富士山': [{ id: 'fss', name: '富士山下', lyric: '东京之旅一早比一世遥远' }],
  '东京': [{ id: 'dcyy-dj-1', name: '到此一游', lyric: '没有你 再攀东京的雪山' }],
  '横滨': [{ id: 'dyl-hb', name: '第一类接触', lyric: 'from California to Guangzhou and Yokohama to Cheung Chau' }],
  '冲绳': [{ id: 'dyl-cs', name: '第一类接触', lyric: 'from Alabama to Macau and Okinawa to Lantau' }],
  '长崎': [{ id: 'sym-cq', name: '随意门', lyric: '这面告别 长崎市' }],
  '明治通': [{ id: 'wzs-mzt', name: '味之素', lyric: '明治通的快餐也都有用' }],
  '猿乐町': [{ id: 'wzs-yld', name: '味之素', lyric: '猿乐町的主妇也都有用' }],
  '关西': [{ id: 'buai-gx', name: '如果这一秒钟你跟我讲你不爱我', lyric: '那次你引我妒忌（关西地震）' }],
  '泰国沙滩': [{ id: 'ddhr-tgst', name: '打得火热', lyric: '骑着大象游肯雅 泰国沙滩砌沙' }],
  '沙巴': [{ id: 'dcyy-sb', name: '到此一游', lyric: '没有你 再躺沙巴的海滩' }],
  '巴厘岛': [{ id: 'xygg-bld', name: '像一句广告', lyric: '只不过去趟巴厘岛' }],
  '伊朗': [{ id: 'dyl-yl', name: '第一类接触', lyric: '...to Iran' }],
  '伊拉克': [{ id: 'wfc-ylk', name: '万佛朝宗', lyric: '伊拉克的荒土中 这美军想找家国梦' }],
  '波斯湾': [{ id: 'buai-bsw', name: '如果这一秒钟你跟我讲你不爱我', lyric: '那次你抱我入睡（波斯湾政变）' }],
  '伦敦': [{ id: 'bruj-ld', name: '不如不见', lyric: '伦敦总依恋雨点' }],
  'Camden Town': [{ id: 'hlcz-ct', name: '滑铁卢车站', lyric: 'Camden Town 渡圣诞' }],
  'Old Bond Street': [{ id: 'hlcz-obt', name: '滑铁卢车站', lyric: 'Old Bond Street 大醉几晚' }],
  '巴黎': [{ id: 'dyyps-bl', name: '第一个雅皮士', lyric: '走过巴黎 更想看看南美的古迹' }],
  '波尔多': [{ id: 'dcyy-bed', name: '到此一游', lyric: '没有你 再访波都的古堡' }],
  '日内瓦': [{ id: 'by-rnw', name: '伴游', lyric: '就像荡漾在日内瓦的大湖上' }],
  '东德': [{ id: 'buai-dd', name: '如果这一秒钟你跟我讲你不爱我', lyric: '那次你吻我额上（东德开放了）' }],
  '东欧': [{ id: 'buai-do', name: '如果这一秒钟你跟我讲你不爱我', lyric: '那次你怨我乏味（东欧剧变）' }],
  '斯德哥尔摩': [{ id: 'sdgem', name: '斯德哥尔摩情人', lyric: '斯德哥尔摩情人' }],
  '北欧': [{ id: 'dyyps-bo', name: '第一个雅皮士', lyric: '买了房子 更想放放北欧的设计' }],
  '捷克': [{ id: 'xsst-jk', name: '心深伤透', lyric: '捷克 秘鲁 亚尔及利亚' }],
  '罗马': [{ id: 'sym-lm', name: '随意门', lyric: '两步以内 游罗马' }],
  '巴塞罗那': [{ id: 'dyl-bsln', name: '第一类接触', lyric: 'and Barcelona...' }],
  '乌拉山脉': [{ id: 'ag-wlsm', name: '阿怪', lyric: '还没攀过乌拉山脉' }],
  '北美洲': [{ id: 'bz-zzn', name: '不知所谓', lyric: '由番茄讲到北美洲' }],
  '美国': [{ id: 'wen-mg', name: '蚊', lyric: '美国暗示马上要出兵' }],
  'Alabama': [{ id: 'dyl-ala', name: '第一类接触', lyric: 'From Alabama...' }],
  '第五街': [{ id: 'by-dwj', name: '伴游', lyric: '就像日落后第五街上游荡' }],
  '华尔街': [{ id: 'wzs-hej', name: '味之素', lyric: '华尔街也都有用' }],
  '纽约': [{ id: 'lxjf-nj', name: '零下几分钟', lyric: '走过地铁白烟纽约寒冬' }],
  '大峡谷': [{ id: 'xgg-dxg', name: '新广告歌', lyric: '七天观光大峡谷' }],
  '洛杉矶': [{ id: 'aspl-lsj', name: '阿士匹灵', lyric: '如就要down机 救药却在洛杉矶' }],
  '荷里活': [{ id: 'bz-hlh', name: '不知所谓', lyric: '谈及荷里活 会说到字母汤' }],
  '好莱坞': [{ id: 'xxn-hlw', name: '谢谢侬', lyric: '好莱坞是演员们的美梦' }],
  'California': [{ id: 'dyl-ca', name: '第一类接触', lyric: 'From California...' }],
  '加州': [{ id: 'bali-jz', name: '八里公路', lyric: '加州那边如何 该怎么细问' }],
  '拉斯维加斯': [{ id: 'sym-lswjs', name: '随意门', lyric: '四步以外 逛赌城' }],
  '澳洲': [{ id: 'pn-az', name: '陪你度过漫长岁月', lyric: '澳洲' }],
  '纽西兰': [{ id: 'sym-nxl', name: '随意门', lyric: '那面到达 纽西兰' }],
  '埃及陵墓': [{ id: 'by-ajlm', name: '伴游', lyric: '就像在慢慢地逛埃及陵墓' }],
  '肯雅': [{ id: 'ddhr-ky', name: '打得火热', lyric: '骑着大象游肯雅' }],
  '阿尔及利亚': [{ id: 'xsst-ajl', name: '心深伤透', lyric: '捷克 秘鲁 亚尔及利亚' }],
  '南美': [{ id: 'rdyl-nm', name: '热带雨林', lyric: '呼吸到南美的暑气' }],
  '巴西': [{ id: 'mlop-bx', name: '玛利奥派对', lyric: '我不要飞巴西度假期' }],
  '秘鲁': [{ id: 'xsst-bl', name: '心深伤透', lyric: '捷克 秘鲁 亚尔及利亚' }],
  '北极': [{ id: 'ag-bj', name: '阿怪', lyric: '来不及到北极看苔原带' }],
  '赤道': [{ id: 'ddq', name: '当这地球没有花', lyric: '当赤道留住雪花 眼泪融掉细沙' }],
  '古巴': [{ id: 'by-gb', name: '伴游', lyric: '像古巴里滑着巨浪' }],
};

const COVERS: Record<string, string> = {
  '恒山': 'https://images.unsplash.com/photo-1561214115-f2f134cc4912?w=800&q=80',
  '天山': 'https://images.unsplash.com/photo-1561214115-f2f134cc4912?w=800&q=80',
  '北京': 'https://images.unsplash.com/photo-1584464491033-06628f3a6b7b?w=800&q=80',
  '丝路': 'https://images.unsplash.com/photo-1548625361-1eb0ad8f3c95?w=800&q=80',
  '龙脊': 'https://images.unsplash.com/photo-1590736969955-71cc94901107?w=800&q=80',
  '广州': 'https://images.unsplash.com/photo-1592483657936-c4c0c7ccadfe?w=800&q=80',
  '中英谈判': 'https://images.unsplash.com/photo-1584464491033-06628f3a6b7b?w=800&q=80',
  '狮子山': 'https://images.unsplash.com/photo-1624824116737-0e6fb6be2d3a?w=800&q=80',
  '香江': 'https://images.unsplash.com/photo-1536599018102-9f803c140fc1?w=800&q=80',
  '时代广场': 'https://images.unsplash.com/photo-1564502911-3dcbf56e7b83?w=800&q=80',
  '香港': 'https://images.unsplash.com/photo-1536599018102-9f803c140fc1?w=800&q=80',
  '深湾': 'https://images.unsplash.com/photo-1536599018102-9f803c140fc1?w=800&q=80',
  '中区': 'https://images.unsplash.com/photo-1572960783399-c06e6af5c012?w=800&q=80',
  '东涌': 'https://images.unsplash.com/photo-1536599018102-9f803c140fc1?w=800&q=80',
  '摩天轮': 'https://images.unsplash.com/photo-1517030330234-94c4fb948ebc?w=800&q=80',
  '迪士尼乐园': 'https://images.unsplash.com/photo-1536599018102-9f803c140fc1?w=800&q=80',
  '尖沙咀': 'https://images.unsplash.com/photo-1531259683007-016a7b628fc3?w=800&q=80',
  '大屿山': 'https://images.unsplash.com/photo-1536599018102-9f803c140fc1?w=800&q=80',
  '长洲': 'https://images.unsplash.com/photo-1536599018102-9f803c140fc1?w=800&q=80',
  '大澳': 'https://images.unsplash.com/photo-1536599018102-9f803c140fc1?w=800&q=80',
  '澳门': 'https://images.unsplash.com/photo-1511181336107-c83a2861d200?w=800&q=80',
  '台北': 'https://images.unsplash.com/photo-1532558598-7d599b1c93fd?w=800&q=80',
  '通化街': 'https://images.unsplash.com/photo-1532558598-7d599b1c93fd?w=800&q=80',
  '大安公园': 'https://images.unsplash.com/photo-1532558598-7d599b1c93fd?w=800&q=80',
  '富士山': 'https://images.unsplash.com/photo-1490806843957-31f4c9a91c65?w=800&q=80',
  '东京': 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&q=80',
  '横滨': 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&q=80',
  '冲绳': 'https://images.unsplash.com/photo-1551918120-9739cb430c6d?w=800&q=80',
  '长崎': 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=800&q=80',
  '明治通': 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&q=80',
  '猿乐町': 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&q=80',
  '关西': 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=800&q=80',
  '泰国沙滩': 'https://images.unsplash.com/photo-1508009603885-50cf7c579365?w=800&q=80',
  '沙巴': 'https://images.unsplash.com/photo-1590523277543-a94d2e4eb00b?w=800&q=80',
  '巴厘岛': 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=800&q=80',
  '伊朗': 'https://images.unsplash.com/photo-1577956251088-2f76e255d762?w=800&q=80',
  '伊拉克': 'https://images.unsplash.com/photo-1577956251088-2f76e255d762?w=800&q=80',
  '波斯湾': 'https://images.unsplash.com/photo-1577956251088-2f76e255d762?w=800&q=80',
  '伦敦': 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&q=80',
  'Camden Town': 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&q=80',
  'Old Bond Street': 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&q=80',
  '巴黎': 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=800&q=80',
  '波尔多': 'https://images.unsplash.com/photo-1527561003557-92f9320ec4b9?w=800&q=80',
  '日内瓦': 'https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?w=800&q=80',
  '东德': 'https://images.unsplash.com/photo-1513326738677-b964603b136d?w=800&q=80',
  '东欧': 'https://images.unsplash.com/photo-1513326738677-b964603b136d?w=800&q=80',
  '斯德哥尔摩': 'https://images.unsplash.com/photo-1527866512809-4ac0a81eb385?w=800&q=80',
  '北欧': 'https://images.unsplash.com/photo-1527866512809-4ac0a81eb385?w=800&q=80',
  '捷克': 'https://images.unsplash.com/photo-1519677100203-a0e668c92439?w=800&q=80',
  '罗马': 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=800&q=80',
  '巴塞罗那': 'https://images.unsplash.com/photo-1583422409516-2895a77efded?w=800&q=80',
  '乌拉山脉': 'https://images.unsplash.com/photo-1513326738677-b964603b136d?w=800&q=80',
  '北美洲': 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=800&q=80',
  '美国': 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=800&q=80',
  'Alabama': 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=800&q=80',
  '第五街': 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=800&q=80',
  '华尔街': 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=800&q=80',
  '纽约': 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=800&q=80',
  '大峡谷': 'https://images.unsplash.com/photo-1615557749858-50b3e30cd7ec?w=800&q=80',
  '洛杉矶': 'https://images.unsplash.com/photo-1501594907352-04cda38ebc29?w=800&q=80',
  '荷里活': 'https://images.unsplash.com/photo-1608938822488-71ee6b020e89?w=800&q=80',
  '好莱坞': 'https://images.unsplash.com/photo-1608938822488-71ee6b020e89?w=800&q=80',
  'California': 'https://images.unsplash.com/photo-1501594907352-04cda38ebc29?w=800&q=80',
  '加州': 'https://images.unsplash.com/photo-1501594907352-04cda38ebc29?w=800&q=80',
  '拉斯维加斯': 'https://images.unsplash.com/photo-1605833556294-ea5c7a74f57d?w=800&q=80',
  '澳洲': 'https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?w=800&q=80',
  '纽西兰': 'https://images.unsplash.com/photo-1507699622108-4be3abd695ad?w=800&q=80',
  '埃及陵墓': 'https://images.unsplash.com/photo-1539650116574-8efeb43e2750?w=800&q=80',
  '肯雅': 'https://images.unsplash.com/photo-1516426122078-c23e76319801?w=800&q=80',
  '阿尔及利亚': 'https://images.unsplash.com/photo-1539650116574-8efeb43e2750?w=800&q=80',
  '南美': 'https://images.unsplash.com/photo-1518639192441-8fce0a366e2e?w=800&q=80',
  '巴西': 'https://images.unsplash.com/photo-1518639192441-8fce0a366e2e?w=800&q=80',
  '秘鲁': 'https://images.unsplash.com/photo-1518639192441-8fce0a366e2e?w=800&q=80',
  '北极': 'https://images.unsplash.com/photo-1579033461380-adb47c3eb938?w=800&q=80',
  '赤道': 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80',
  '古巴': 'https://images.unsplash.com/photo-1587397845856-e6cf49176c70?w=800&q=80',
};

const DESCRIPTIONS: Record<string, string> = {
  '恒山': '《信心花舍》里唱道：爱令我自信如恒山——爱的力量如恒山般坚定不移。',
  '天山': '睡莲在天山，陈奕迅歌中最美的自然意象之一。',
  '北京': '北京的一粒沙，吹进一个温暖的胡同——万佛朝宗里最温暖的画面。',
  '丝路': '其实我曾一个闯丝路——年少轻狂的独自远行。',
  '龙脊': '龙脊，放假行，唔谂公事——Eason歌中的偷闲时光。',
  '广州': 'From California to Guangzhou，跨越大洋的旅程终点。',
  '中英谈判': '1997年香港回归的历史性时刻，化作歌中的一句心事。',
  '狮子山': '狮子山中见证人群里，失散团聚——香港精神的象征。',
  '香江': '不朽香江到处是名句，心里无惧。',
  '时代广场': '黄金广场内分手，在时代门外再聚。',
  '香港': '如今香港多转变吗，大家好吗。',
  '深湾': '深湾的沙滩之中，与你晒一天太阳。',
  '中区': '中区的车声之中，与你手牵手散步。',
  '东涌': '东涌的街边摊中，与你去找小背囊。',
  '摩天轮': '天荒地老流连在摩天轮，在高处凝望世界流动。',
  '迪士尼乐园': '迪士尼里寻找快乐。',
  '尖沙咀': '出尖沙咀令人太累。',
  '大屿山': 'From Alabama to Macau and Okinawa to Lantau.',
  '长洲': 'From California to Guangzhou and Yokohama to Cheung Chau.',
  '大澳': '未共你当天探过大澳。',
  '澳门': 'From Alabama to Macau。',
  '台北': '新鲜的事情很多，在台北街头。',
  '通化街': '最后是一个关于在通化街寻找美食的故事。',
  '大安公园': '宁愿在大安公园捉迷藏。',
  '富士山': '谁能凭爱意要富士山私有。',
  '东京': '没有你，再攀东京的雪山。',
  '横滨': 'From California to Guangzhou and Yokohama to Cheung Chau.',
  '冲绳': 'From Alabama to Macau and Okinawa to Lantau.',
  '长崎': '这面告别，长崎市。',
  '明治通': '明治通的快餐也都有用。',
  '猿乐町': '猿乐町的主妇也都有用。',
  '关西': '那次你引我妒忌（关西地震）。',
  '泰国沙滩': '骑着大象游肯雅，泰国沙滩砌沙。',
  '沙巴': '没有你，再躺沙巴的海滩。',
  '巴厘岛': '只不过去趟巴厘岛。',
  '伊朗': 'Eason歌中横跨全球的旅程坐标之一。',
  '伊拉克': '伊拉克的荒土中，这美军想找家国梦。',
  '波斯湾': '那次你抱我入睡（波斯湾政变）——世界大事与个人情感的交织。',
  '伦敦': '伦敦总依恋雨点。',
  'Camden Town': 'Camden Town渡圣诞。',
  'Old Bond Street': 'Old Bond Street大醉几晚。',
  '巴黎': '走过巴黎，更想看看南美的古迹。',
  '波尔多': '没有你，再访波都的古堡。',
  '日内瓦': '就像荡漾在日内瓦的大湖上。',
  '东德': '那次你吻我额上（东德开放了）。',
  '东欧': '那次你怨我乏味（东欧剧变）——历史洪流中的微小情感。',
  '斯德哥尔摩': '斯德哥尔摩情人。',
  '北欧': '买了房子，更想放放北欧的设计。',
  '捷克': '捷克、秘鲁、亚尔及利亚——歌中横跨世界的速写。',
  '罗马': '两步以内，游罗马。',
  '巴塞罗那': 'Eason第一类接触中的全球坐标之一。',
  '乌拉山脉': '还没攀过乌拉山脉——世界太大，时间太少。',
  '北美洲': '由番茄讲到北美洲。',
  '美国': '美国暗示马上要出兵。',
  'Alabama': 'Eason第一类接触的起点之一。',
  '第五街': '就像日落后第五街上游荡。',
  '华尔街': '华尔街也都有用。',
  '纽约': '走过地铁白烟纽约寒冬。',
  '大峡谷': '七天观光大峡谷。',
  '洛杉矶': '如就要down机，救药却在洛杉矶。',
  '荷里活': '谈及荷里活，会说到字母汤。',
  '好莱坞': '好莱坞是演员们的美梦。',
  'California': 'Eason第一类接触的加州坐标。',
  '加州': '加州那边如何，该怎么细问。',
  '拉斯维加斯': '四步以外，逛赌城。',
  '澳洲': '陪你度过漫长岁月，澳洲。',
  '纽西兰': '那面到达，纽西兰。',
  '埃及陵墓': '就像在慢慢地逛埃及陵墓。',
  '肯雅': '骑着大象游肯雅。',
  '阿尔及利亚': '捷克、秘鲁、亚尔及利亚——横跨三洲的歌。',
  '南美': '呼吸到南美的暑气。',
  '巴西': '我不要飞巴西度假期。',
  '秘鲁': '捷克、秘鲁、亚尔及利亚。',
  '北极': '来不及到北极看苔原带。',
  '赤道': '当赤道留住雪花，眼泪融掉细沙。',
  '古巴': '像古巴里滑着巨浪。',
};

export const LOCATIONS: Location[] = LYRIC_LOCATIONS.map((loc) => {
  const songs = songData[loc.name] ?? [{ id: `song-${slug(loc.name)}`, name: '未知', lyric: '' }];
  return {
    id: slug(loc.name),
    ...loc,
    description: DESCRIPTIONS[loc.name] ?? '',
    cover: COVERS[loc.name] ?? 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80',
    songs: songs.map((s, i) => ({
      id: s.id,
      name: s.name,
      artist: '陈奕迅',
      year: 2000 + (i % 15),
      lyric: s.lyric,
    })),
    checkinCount: deterministicCount(loc.name),
  };
});

export const getLocationById = (id: string): Location | undefined => {
  // Dynamic route params may arrive URL-encoded (e.g. "%E5%AF%8C%E5%A3%AB%E5%B1%B1"
  // instead of "富士山"); decode so both code-level and route-level lookups match.
  let key = id;
  try {
    if (id.includes('%')) key = decodeURIComponent(id);
  } catch {
    /* leave as-is if not valid percent-encoding */
  }
  return LOCATIONS.find((l) => l.id === key);
};