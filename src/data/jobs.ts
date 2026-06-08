export interface JobRequirement {
  category: string;
  items: string[];
}

export interface JobPost {
  id: string;
  company: string;
  companyLogo: string;
  position: string;
  department: string;
  location: string;
  salary: string;
  experience: string;
  education: string;
  type: "全职" | "实习" | "校招";
  tags: string[];
  requirements: JobRequirement[];
  responsibilities: string[];
  benefits: string[];
  postedAt: string;
}

export const JOB_LISTINGS: JobPost[] = [
  {
    id: "bytedance-frontend-senior",
    company: "字节跳动",
    companyLogo: "B",
    position: "高级前端开发工程师",
    department: "抖音事业部",
    location: "北京·海淀区",
    salary: "40-70K·16薪",
    experience: "3-5年",
    education: "本科及以上",
    type: "全职",
    tags: ["React", "TypeScript", "Node.js", "性能优化"],
    requirements: [
      {
        category: "技术能力",
        items: [
          "精通 React/Vue 等主流前端框架，深入理解其核心原理",
          "熟练使用 TypeScript，具备良好的类型设计能力",
          "熟悉前端工程化体系（Webpack/Vite/Rollup等）",
          "掌握前端性能优化方法论，有实际优化案例",
          "了解 Node.js，能进行 BFF 层开发",
        ],
      },
      {
        category: "项目经验",
        items: [
          "有大型 SPA/SSR 项目开发经验",
          "有组件库或基础设施建设经验优先",
          "有跨端（H5/小程序/RN）开发经验优先",
          "有高并发、大流量场景前端优化经验优先",
        ],
      },
      {
        category: "软技能",
        items: [
          "良好的沟通协作能力，能跨团队推进项目",
          "具备技术选型和架构设计能力",
          "有技术分享和团队带教意识",
          "关注前端技术发展，有持续学习能力",
        ],
      },
    ],
    responsibilities: [
      "负责抖音 Web 端核心功能的开发与维护",
      "参与前端基础设施建设，推动工程化实践",
      "优化页面性能和用户体验，保障高可用性",
      "参与技术方案设计和代码评审",
      "指导初级工程师，推动团队技术成长",
    ],
    benefits: [
      "免费三餐 + 下午茶",
      "弹性工作制",
      "股票期权",
      "技术氛围浓厚",
      "国际化团队",
    ],
    postedAt: "2025-01-15",
  },
  {
    id: "bytedance-backend-go",
    company: "字节跳动",
    companyLogo: "B",
    position: "Go 后端开发工程师",
    department: "基础架构部",
    location: "北京·海淀区",
    salary: "35-65K·16薪",
    experience: "2-5年",
    education: "本科及以上",
    type: "全职",
    tags: ["Go", "微服务", "Kubernetes", "分布式系统"],
    requirements: [
      {
        category: "技术能力",
        items: [
          "精通 Go 语言，深入理解 goroutine、channel 等并发机制",
          "熟悉微服务架构，有 gRPC/Protobuf 实际使用经验",
          "熟悉 Kubernetes 和容器化部署",
          "掌握 MySQL/Redis/Kafka 等中间件的使用和调优",
          "了解分布式系统理论（CAP/一致性哈希等）",
        ],
      },
      {
        category: "项目经验",
        items: [
          "有高并发系统开发经验，QPS 万级以上优先",
          "有分布式存储或计算系统开发经验优先",
          "有中间件或基础组件开发经验优先",
        ],
      },
      {
        category: "软技能",
        items: [
          "具备系统性思维，能从全局视角分析问题",
          "有较强的故障排查和性能调优能力",
          "良好的文档习惯和技术分享意识",
        ],
      },
    ],
    responsibilities: [
      "负责字节跳动基础架构核心服务的开发",
      "设计和实现高可用、高性能的分布式系统",
      "参与技术方案评审和架构升级",
      "保障线上服务稳定运行，处理故障应急",
    ],
    benefits: [
      "免费三餐 + 下午茶",
      "弹性工作制",
      "股票期权",
      "技术大牛云集",
    ],
    postedAt: "2025-01-12",
  },
  {
    id: "tencent-frontend",
    company: "腾讯",
    companyLogo: "T",
    position: "前端开发工程师",
    department: "微信事业群",
    location: "深圳·南山区",
    salary: "30-55K·15薪",
    experience: "2-4年",
    education: "本科及以上",
    type: "全职",
    tags: ["小程序", "React", "TypeScript", "跨端开发"],
    requirements: [
      {
        category: "技术能力",
        items: [
          "熟练掌握 HTML/CSS/JavaScript 基础",
          "精通 React 或 Vue 框架，有深入理解",
          "熟悉微信小程序开发框架和生态",
          "掌握 TypeScript，有类型化开发经验",
          "了解 Flutter/RN 等跨端技术",
        ],
      },
      {
        category: "项目经验",
        items: [
          "有微信生态内开发经验优先",
          "有跨端/跨平台项目经验",
          "有 C 端产品开发经验，重视用户体验",
          "有开源项目贡献经验优先",
        ],
      },
      {
        category: "软技能",
        items: [
          "用户导向，注重产品体验和细节",
          "良好的跨团队沟通能力",
          "对技术有热情，关注行业趋势",
        ],
      },
    ],
    responsibilities: [
      "负责微信相关 Web 端和小程序的开发",
      "优化页面加载速度和交互体验",
      "参与前端技术选型和架构设计",
      "编写高质量、可维护的代码",
    ],
    benefits: [
      "住房补贴",
      "免费班车",
      "年度体检",
      "股票期权",
      "丰富社团活动",
    ],
    postedAt: "2025-01-10",
  },
  {
    id: "alibaba-java-senior",
    company: "阿里巴巴",
    companyLogo: "A",
    position: "高级 Java 开发工程师",
    department: "淘宝技术部",
    location: "杭州·余杭区",
    salary: "35-60K·16薪",
    experience: "3-5年",
    education: "本科及以上",
    type: "全职",
    tags: ["Java", "Spring Boot", "分布式", "高并发"],
    requirements: [
      {
        category: "技术能力",
        items: [
          "精通 Java 语言和 JVM 原理，有性能调优经验",
          "深入理解 Spring 生态（Spring Boot/Cloud）",
          "熟悉分布式系统设计（服务治理/限流/熔断/降级）",
          "掌握 MySQL 调优和分库分表方案",
          "熟悉 Redis/MQ/Zookeeper 等中间件",
        ],
      },
      {
        category: "项目经验",
        items: [
          "有电商或交易系统开发经验优先",
          "有秒杀/大促场景技术保障经验",
          "有领域驱动设计（DDD）实践经验",
          "有微服务拆分和治理经验",
        ],
      },
      {
        category: "软技能",
        items: [
          "具备业务理解力，能从业务视角思考技术方案",
          "有技术规划和架构演进的意识",
          "善于总结复盘，有持续改进意识",
        ],
      },
    ],
    responsibilities: [
      "负责淘宝核心交易系统的开发和维护",
      "应对双11等大促场景的技术挑战",
      "参与系统架构升级和技术攻关",
      "编写技术方案和架构文档",
      "参与 Code Review 和技术分享",
    ],
    benefits: [
      "股票期权",
      "年度旅游",
      "iHome 购房贷款",
      "弹性工作",
      "技术成长空间大",
    ],
    postedAt: "2025-01-08",
  },
  {
    id: "meituan-product",
    company: "美团",
    companyLogo: "M",
    position: "产品经理",
    department: "到店事业群",
    location: "北京·朝阳区",
    salary: "25-45K·15薪",
    experience: "2-5年",
    education: "本科及以上",
    type: "全职",
    tags: ["产品策划", "数据分析", "用户增长", "O2O"],
    requirements: [
      {
        category: "专业能力",
        items: [
          "具备产品规划能力，能独立负责一个产品方向",
          "数据分析能力强，能通过数据驱动决策",
          "有用户增长或留存相关项目经验",
          "熟悉 O2O 或本地生活行业优先",
        ],
      },
      {
        category: "项目经验",
        items: [
          "有从0到1产品搭建经验优先",
          "有千万级用户产品经验优先",
          "有商业化变现经验优先",
        ],
      },
      {
        category: "软技能",
        items: [
          "逻辑清晰，表达能力强",
          "自驱力强，能主动发现问题并提出解决方案",
          "抗压能力强，适应快节奏工作",
          "有同理心，能站在用户角度思考",
        ],
      },
    ],
    responsibilities: [
      "负责美团到店相关产品的规划和设计",
      "分析用户需求，制定产品策略和路线图",
      "协调设计、研发、测试推进项目落地",
      "通过数据分析持续优化产品体验",
    ],
    benefits: [
      "股票期权",
      "餐饮补贴",
      "年度体检",
      "晋升通道清晰",
    ],
    postedAt: "2025-01-14",
  },
  {
    id: "xiaomi-ai-engineer",
    company: "小米",
    companyLogo: "X",
    position: "AI 算法工程师",
    department: "AI 实验室",
    location: "北京·海淀区",
    salary: "40-80K·14薪",
    experience: "3-5年",
    education: "硕士及以上",
    type: "全职",
    tags: ["NLP", "深度学习", "大模型", "PyTorch"],
    requirements: [
      {
        category: "技术能力",
        items: [
          "精通深度学习框架（PyTorch/TensorFlow）",
          "熟悉 NLP/CV 任一领域的核心算法和最新进展",
          "了解大模型训练和推理优化技术",
          "有论文发表经验优先（ACL/EMNLP/CVPR等）",
          "扎实的数学基础和编程能力",
        ],
      },
      {
        category: "项目经验",
        items: [
          "有大模型微调或应用落地经验优先",
          "有搜索引擎或推荐系统算法经验优先",
          "有端侧 AI 模型部署经验优先",
        ],
      },
      {
        category: "软技能",
        items: [
          "对 AI 技术有浓厚兴趣和洞察力",
          "有良好的实验设计和分析能力",
          "善于跨职能协作，推动算法落地",
        ],
      },
    ],
    responsibilities: [
      "负责 AI 大模型相关算法的研究和开发",
      "探索大模型在手机/IoT 场景的落地应用",
      "优化模型推理性能，适配端侧部署",
      "跟踪 AI 前沿技术，输出技术方案",
    ],
    benefits: [
      "员工内购优惠",
      "股票期权",
      "弹性工作",
      "AI 硬件体验",
    ],
    postedAt: "2025-01-13",
  },
  {
    id: "pinduoduo-backend",
    company: "拼多多",
    companyLogo: "P",
    position: "后端开发工程师",
    department: "交易系统部",
    location: "上海·长宁区",
    salary: "45-80K·18薪",
    experience: "2-5年",
    education: "本科及以上",
    type: "全职",
    tags: ["Java/Go", "分布式", "高并发", "电商"],
    requirements: [
      {
        category: "技术能力",
        items: [
          "精通 Java 或 Go 语言",
          "熟悉分布式系统设计和微服务架构",
          "掌握 MySQL、Redis 等存储系统",
          "有高并发系统设计和开发经验",
          "了解消息队列和异步处理机制",
        ],
      },
      {
        category: "项目经验",
        items: [
          "有交易/支付/订单系统开发经验优先",
          "有百亿级数据处理经验优先",
          "有分布式事务解决方案经验优先",
        ],
      },
      {
        category: "软技能",
        items: [
          "结果导向，执行力强",
          "能在高压环境下保持高质量输出",
          "有极客精神和快速学习能力",
        ],
      },
    ],
    responsibilities: [
      "负责拼多多核心交易系统开发",
      "设计高可用、高性能的分布式服务",
      "保障大促期间系统稳定性",
      "持续优化系统架构和代码质量",
    ],
    benefits: [
      "极具竞争力的薪资",
      "股票期权",
      "快速晋升通道",
      "扁平管理",
    ],
    postedAt: "2025-01-11",
  },
  {
    id: "baidu-frontend",
    company: "百度",
    companyLogo: "D",
    position: "前端开发工程师",
    department: "搜索架构部",
    location: "北京·海淀区",
    salary: "25-45K·15薪",
    experience: "1-3年",
    education: "本科及以上",
    type: "全职",
    tags: ["React", "性能优化", "SSR", "搜索"],
    requirements: [
      {
        category: "技术能力",
        items: [
          "熟练掌握 HTML/CSS/JavaScript",
          "精通 React 框架及其生态",
          "了解 SSR 和同构渲染原理",
          "掌握前端性能优化技巧",
          "了解 Node.js 和 BFF 开发",
        ],
      },
      {
        category: "项目经验",
        items: [
          "有搜索引擎或信息流产品开发经验优先",
          "有 SSR/SSG 项目经验优先",
          "有前端监控体系建设经验优先",
        ],
      },
      {
        category: "软技能",
        items: [
          "对搜索产品有理解和热情",
          "善于钻研技术细节",
          "有良好的代码洁癖",
        ],
      },
    ],
    responsibilities: [
      "负责百度搜索结果页前端开发",
      "优化搜索页面加载速度和渲染性能",
      "参与前端架构升级和技术创新",
      "建设前端监控和质量保障体系",
    ],
    benefits: [
      "股票期权",
      "弹性工作",
      "技术培训",
      "AI 技术氛围",
    ],
    postedAt: "2025-01-09",
  },
  {
    id: "huawei-embedded",
    company: "华为",
    companyLogo: "H",
    position: "嵌入式开发工程师",
    department: "终端BG",
    location: "深圳·龙岗区",
    salary: "30-55K·14薪",
    experience: "3-5年",
    education: "本科及以上",
    type: "全职",
    tags: ["C/C++", "RTOS", "驱动开发", "芯片"],
    requirements: [
      {
        category: "技术能力",
        items: [
          "精通 C/C++ 语言，有嵌入式开发经验",
          "熟悉 RTOS（FreeRTOS/RT-Thread等）",
          "了解 ARM/RISC-V 架构和指令集",
          "有设备驱动或 BSP 开发经验",
          "熟悉硬件接口协议（SPI/I2C/UART等）",
        ],
      },
      {
        category: "项目经验",
        items: [
          "有手机/IoT 设备固件开发经验优先",
          "有芯片级调试和性能优化经验优先",
          "有安全启动或 TrustZone 开发经验优先",
        ],
      },
      {
        category: "软技能",
        items: [
          "严谨细致，注重代码质量和可靠性",
          "有系统性问题排查能力",
          "愿意深入底层，有钻研精神",
        ],
      },
    ],
    responsibilities: [
      "负责华为终端设备的嵌入式软件开发",
      "优化系统性能和功耗",
      "参与芯片适配和驱动开发",
      "保障设备固件的稳定性和安全性",
    ],
    benefits: [
      "股票期权",
      "内部购物优惠",
      "完善培训体系",
      "海外机会",
    ],
    postedAt: "2025-01-07",
  },
  {
    id: "bytedance-data",
    company: "字节跳动",
    companyLogo: "B",
    position: "数据分析师",
    department: "数据平台部",
    location: "上海·杨浦区",
    salary: "25-45K·15薪",
    experience: "1-3年",
    education: "本科及以上",
    type: "全职",
    tags: ["SQL", "Python", "数据建模", "A/B测试"],
    requirements: [
      {
        category: "技术能力",
        items: [
          "精通 SQL，能处理复杂的数据查询和分析",
          "熟练使用 Python 进行数据处理和可视化",
          "掌握统计学基础和 A/B 测试方法",
          "了解数据仓库和数据建模方法论",
          "熟悉 BI 工具（Tableau/Superset等）",
        ],
      },
      {
        category: "项目经验",
        items: [
          "有互联网数据分析经验优先",
          "有用户增长或商业化分析经验优先",
          "有数据产品化经验优先",
        ],
      },
      {
        category: "软技能",
        items: [
          "数据敏感度高，善于从数据中发现问题",
          "表达能力强，能将分析结果清晰传达",
          "业务理解力强，能结合业务提出建议",
        ],
      },
    ],
    responsibilities: [
      "负责业务数据的分析和洞察输出",
      "设计并执行 A/B 测试，评估产品效果",
      "建设数据指标体系，监控业务健康度",
      "支持业务决策，输出分析报告",
    ],
    benefits: [
      "免费三餐",
      "弹性工作",
      "股票期权",
      "数据驱动文化",
    ],
    postedAt: "2025-01-06",
  },
  {
    id: "tencent-ai-product",
    company: "腾讯",
    companyLogo: "T",
    position: "AI 产品经理",
    department: "CSIG",
    location: "深圳·南山区",
    salary: "30-55K·15薪",
    experience: "2-5年",
    education: "本科及以上",
    type: "全职",
    tags: ["AI产品", "大模型", "B端", "云服务"],
    requirements: [
      {
        category: "专业能力",
        items: [
          "对 AI/大模型技术有深入理解",
          "有 B 端产品设计和规划经验",
          "能撰写专业的产品需求文档",
          "了解云计算和 AI 行业趋势",
          "有技术背景或 AI 相关项目经验优先",
        ],
      },
      {
        category: "项目经验",
        items: [
          "有 AI 产品从0到1经验优先",
          "有大模型应用落地经验优先",
          "有行业解决方案经验优先",
        ],
      },
      {
        category: "软技能",
        items: [
          "技术理解力强，能和研发团队高效沟通",
          "商业思维敏锐，关注产品商业化",
          "有行业洞察和前瞻性思考",
        ],
      },
    ],
    responsibilities: [
      "负责腾讯云 AI 产品的规划和设计",
      "推动大模型在各行业的应用落地",
      "分析市场需求，制定产品竞争策略",
      "协调研发、设计、市场推进产品迭代",
    ],
    benefits: [
      "股票期权",
      "住房补贴",
      "AI 前沿实践",
      "行业影响力",
    ],
    postedAt: "2025-01-05",
  },
  {
    id: "alibaba-frontend",
    company: "阿里巴巴",
    companyLogo: "A",
    position: "前端技术专家",
    department: "蚂蚁集团",
    location: "杭州·西湖区",
    salary: "45-75K·16薪",
    experience: "5年以上",
    education: "本科及以上",
    type: "全职",
    tags: ["React", "微前端", "可视化", "金融科技"],
    requirements: [
      {
        category: "技术能力",
        items: [
          "精通前端全栈技术体系，有架构设计能力",
          "有微前端架构设计和实施经验",
          "熟悉数据可视化和图形渲染（Canvas/WebGL/D3）",
          "掌握前端安全、性能、可访问性等专项能力",
          "有 Node.js 服务端开发能力",
        ],
      },
      {
        category: "项目经验",
        items: [
          "有金融科技领域前端开发经验优先",
          "有大规模前端基础设施建设经验",
          "有跨团队技术方案推动经验",
          "有开源项目维护或核心贡献经验优先",
        ],
      },
      {
        category: "软技能",
        items: [
          "具备技术领导力，能影响团队技术方向",
          "善于系统性思考，关注长期技术规划",
          "有技术布道和人才培养能力",
        ],
      },
    ],
    responsibilities: [
      "负责蚂蚁核心金融产品的前端架构",
      "推动微前端和前端基础设施建设",
      "建设数据可视化和交互体验标准",
      "参与技术选型和架构决策",
      "带领技术攻关和难点攻克",
    ],
    benefits: [
      "股票期权",
      "iHome 购房贷款",
      "技术专家通道",
      "金融科技前沿",
    ],
    postedAt: "2025-01-04",
  },
];

export const COMPANY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  "字节跳动": { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200" },
  "腾讯": { bg: "bg-green-50", text: "text-green-700", border: "border-green-200" },
  "阿里巴巴": { bg: "bg-orange-50", text: "text-orange-700", border: "border-orange-200" },
  "美团": { bg: "bg-yellow-50", text: "text-yellow-700", border: "border-yellow-200" },
  "小米": { bg: "bg-red-50", text: "text-red-700", border: "border-red-200" },
  "拼多多": { bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200" },
  "百度": { bg: "bg-sky-50", text: "text-sky-700", border: "border-sky-200" },
  "华为": { bg: "bg-red-50", text: "text-red-800", border: "border-red-200" },
};
