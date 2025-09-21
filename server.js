const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const path = require("path");
const propertyService = require("./services/propertyService");

const app = express();
// 寻找可用端口
function findAvailablePort(startPort = 9999) {
  return new Promise((resolve) => {
    const server = require("net").createServer();
    server.listen(startPort, () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
    server.on("error", () => {
      findAvailablePort(startPort + 1).then(resolve);
    });
  });
}

const PORT = process.env.PORT || 8888;

// 中间件配置
app.use(
  helmet({
    contentSecurityPolicy: false, // 临时禁用CSP以避免资源加载问题
  })
);

// CORS配置 - 允许所有来源访问静态资源
app.use(
  cors({
    origin: true, // 允许所有来源
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  })
);

app.use(morgan("combined"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 设置静态文件目录和模板引擎 - 增强IP访问支持
app.use(
  express.static(path.join(__dirname, "public"), {
    // 设置静态资源的CORS头
    setHeaders: (res, path, stat) => {
      res.header("Access-Control-Allow-Origin", "*");
      res.header(
        "Access-Control-Allow-Methods",
        "GET, POST, PUT, DELETE, OPTIONS"
      );
      res.header(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization, X-Requested-With"
      );
    },
  })
);

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// 专门处理静态资源的路由 - 确保IP访问时正常工作
app.get("/css/*", (req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  next();
});

app.get("/js/*", (req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  next();
});

app.get("/images/*", (req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  next();
});

// 诊断路由 - 检查静态资源访问
app.get("/debug/static", (req, res) => {
  res.json({
    message: "静态资源服务正常",
    timestamp: new Date().toISOString(),
    host: req.get("host"),
    origin: req.get("origin"),
    userAgent: req.get("user-agent"),
  });
});

// 路由配置
app.get("/", (req, res) => {
  res.render("index", {
    title: "广州房产信息查询",
    data: null,
    error: null,
    searchParams: {},
  });
});

// API路由 - 查询房产信息
app.post("/api/search", async (req, res) => {
  try {
    const {
      sProjectName = "",
      sProjectAddress = "",
      sDeveloper = "",
      sPresellNo = "",
      page = 1,
      pageSize = 10,
    } = req.body;

    const searchParams = {
      sProjectName,
      sProjectAddress,
      sDeveloper,
      sPresellNo,
      page: parseInt(page),
      pageSize: parseInt(pageSize),
    };

    const result = await propertyService.searchProperties(searchParams);

    res.json({
      success: true,
      data: result,
      searchParams,
    });
  } catch (error) {
    console.error("搜索出错:", error);
    res.status(500).json({
      success: false,
      error: error.message || "查询失败，请稍后重试",
    });
  }
});

// 页面路由 - 搜索结果页面
app.post("/search", async (req, res) => {
  try {
    const {
      sProjectName = "",
      sProjectAddress = "",
      sDeveloper = "",
      sPresellNo = "",
      page = 1,
      pageSize = 10,
    } = req.body;

    const searchParams = {
      sProjectName,
      sProjectAddress,
      sDeveloper,
      sPresellNo,
      page: parseInt(page),
      pageSize: parseInt(pageSize),
    };

    const result = await propertyService.searchProperties(searchParams);

    console.log("服务器传递给前端的数据结构:", {
      page: result.page,
      total: result.total,
      totalPages: result.totalPages,
      listLength: result.list ? result.list.length : 0,
      hasNext: result.hasNext,
      hasPrev: result.hasPrev,
    });

    res.render("index", {
      title: "广州房产信息查询",
      data: result,
      error: null,
      searchParams,
    });
  } catch (error) {
    console.error("搜索出错:", error);
    res.render("index", {
      title: "广州房产信息查询",
      data: null,
      error: error.message || "查询失败，请稍后重试",
      searchParams: req.body,
    });
  }
});

// 错误处理中间件
app.use((err, req, res, next) => {
  console.error("服务器错误:", err);
  res.status(500).json({
    success: false,
    error: "服务器内部错误",
  });
});

// 404处理
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: "页面未找到",
  });
});

// 获取本地IP地址
function getLocalIP() {
  const os = require("os");
  const interfaces = os.networkInterfaces();

  for (const name of Object.keys(interfaces)) {
    for (const interface of interfaces[name]) {
      // 跳过内部地址和非IPv4地址
      if (interface.family === "IPv4" && !interface.internal) {
        return interface.address;
      }
    }
  }
  return "localhost";
}

// 启动服务器
async function startServer() {
  try {
    const availablePort = process.env.PORT
      ? PORT
      : await findAvailablePort(9999);

    app.listen(availablePort, () => {
      const localIP = getLocalIP();

      console.log("\n🚀 服务器启动成功！");
      console.log("=".repeat(50));
      console.log(`📱 移动端房产查询系统已启动`);
      console.log(`🌐 本地访问: http://localhost:${availablePort}`);
      console.log(`📡 网络访问: http://${localIP}:${availablePort}`);
      console.log(`⏰ 启动时间: ${new Date().toLocaleString("zh-CN")}`);
      console.log("=".repeat(50));
      console.log("💡 提示: 手机和电脑在同一网络下，可使用网络地址访问\n");

      if (availablePort !== PORT) {
        console.log(
          `⚠️  注意: 端口 ${PORT} 被占用，已自动切换到端口 ${availablePort}\n`
        );
      }
    });
  } catch (error) {
    console.error("❌ 服务器启动失败:", error);
  }
}

startServer();
