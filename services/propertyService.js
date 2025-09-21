const axios = require("axios");

class PropertyService {
  constructor() {
    this.baseURL = "https://zfcj.gz.gov.cn/zfcj/fyxx/fdcxmxxRequest";
    this.headers = {
      Accept: "application/json, text/javascript, */*; q=0.01",
      "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Content-Type": "application/json",
      Pragma: "no-cache",
      Referer: "https://zfcj.gz.gov.cn/zfcj/fyxx/fdcxmxx",
      "Sec-Fetch-Dest": "empty",
      "Sec-Fetch-Mode": "cors",
      "Sec-Fetch-Site": "same-origin",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
      "X-Requested-With": "XMLHttpRequest",
      "sec-ch-ua":
        '"Chromium";v="140", "Not=A?Brand";v="24", "Google Chrome";v="140"',
      "sec-ch-ua-mobile": "?0",
      "sec-ch-ua-platform": '"Windows"',
    };
  }

  /**
   * 生成验证码（简单随机数，实际项目中可能需要更复杂的验证码获取逻辑）
   */
  generateValidateCode() {
    return Math.floor(Math.random() * 900000) + 100000;
  }

  /**
   * 批量搜索房产信息（当pageSize > 99时使用）
   * @param {Object} params 搜索参数
   * @param {number} targetPageSize 目标每页数量
   * @param {number} currentPage 当前页码
   */
  async batchSearchProperties(params, targetPageSize, currentPage) {
    const batchSize = 30; // 每次API调用30条
    const totalNeeded = targetPageSize;
    const startRecord = (currentPage - 1) * targetPageSize; // 从第几条记录开始

    let allResults = [];
    let totalCount = 0;
    let currentBatchPage = Math.floor(startRecord / batchSize) + 1;
    let recordsCollected = 0;

    console.log(
      `批量查询: 目标${totalNeeded}条，从第${
        startRecord + 1
      }条开始，当前页${currentPage}`
    );

    try {
      // 持续请求直到收集够数据
      while (recordsCollected < totalNeeded) {
        const batchParams = {
          ...params,
          page: currentBatchPage,
          pageSize: batchSize,
        };

        console.log(`批量请求第${currentBatchPage}页，每页${batchSize}条`);

        // 调用单次搜索
        const batchResult = await this.singleSearchRequest(batchParams);

        if (
          !batchResult.success ||
          !batchResult.list ||
          batchResult.list.length === 0
        ) {
          console.log("批量请求：没有更多数据");
          break;
        }

        // 计算这批数据的起始位置
        const batchStartIndex = (currentBatchPage - 1) * batchSize;
        const skipRecords = Math.max(0, startRecord - batchStartIndex);

        // 截取需要的数据
        const neededFromThisBatch = Math.min(
          totalNeeded - recordsCollected,
          batchResult.list.length - skipRecords
        );

        if (neededFromThisBatch > 0) {
          const slicedData = batchResult.list.slice(
            skipRecords,
            skipRecords + neededFromThisBatch
          );
          allResults = allResults.concat(slicedData);
          recordsCollected += slicedData.length;

          console.log(
            `收集了${slicedData.length}条数据，总计${recordsCollected}条`
          );
        }

        // 更新总数（从第一次请求获取）
        if (totalCount === 0 && batchResult.total > 0) {
          totalCount = batchResult.total;
        }

        currentBatchPage++;

        // 安全检查：防止无限循环
        if (currentBatchPage > 100) {
          console.log("批量请求：达到最大页数限制");
          break;
        }
      }

      // 为每个项目添加销售统计信息
      const processedList = allResults.map((item) => {
        const itemStats = this.calculateItemStatistics(item);
        return {
          ...item,
          soldCount: itemStats.soldCount,
          unsoldCount: itemStats.unsoldCount,
        };
      });

      // 计算总体统计
      const statistics = this.calculateStatistics(processedList);

      // 计算分页信息
      const actualTotal = totalCount || allResults.length;
      const totalPages = Math.ceil(actualTotal / targetPageSize);

      return {
        success: true,
        list: processedList,
        total: actualTotal,
        page: currentPage,
        pageSize: targetPageSize,
        totalPages: totalPages,
        hasNext: currentPage < totalPages,
        hasPrev: currentPage > 1,
        statistics: statistics,
        isBatchMode: true, // 标记这是批量模式
      };
    } catch (error) {
      console.error("批量搜索出错:", error);
      throw error;
    }
  }

  /**
   * 单次搜索请求（内部方法）
   * @param {Object} params 搜索参数
   */
  async singleSearchRequest(params) {
    const {
      sProjectName = "",
      sProjectAddress = "",
      sDeveloper = "",
      sPresellNo = "",
      page = 1,
      pageSize = 10,
    } = params;

    // 构建查询参数
    const queryParams = new URLSearchParams({
      sProjectName: encodeURIComponent(sProjectName),
      sProjectAddress: encodeURIComponent(sProjectAddress),
      sDeveloper: encodeURIComponent(sDeveloper),
      sPresellNo: encodeURIComponent(sPresellNo),
      ValidateCode: this.generateValidateCode(),
      page: page.toString(),
      pageSize: pageSize.toString(),
    });

    const url = `${this.baseURL}?${queryParams}`;

    const response = await axios.get(url, {
      headers: this.headers,
      timeout: 10000,
      validateStatus: function (status) {
        return status < 500;
      },
    });

    if (response.status !== 200) {
      throw new Error(`HTTP错误: ${response.status}`);
    }

    const data = response.data;

    if (data && typeof data === "object") {
      const resultList = data.data || data.list || [];
      const apiTotal = data.totalNum || data.total || data.count;
      const apiTotalPage = data.totalPage || data.totalPages;
      const apiCurrentPage = data.currentPage || data.page;
      const apiPageSize = data.pageSize;

      console.log("API响应字段:", {
        totalNum: data.totalNum,
        totalPage: data.totalPage,
        currentPage: data.currentPage,
        pageSize: data.pageSize,
        listLength: resultList.length,
        status: data.status,
        message: data.message,
      });

      return {
        success: true,
        list: resultList,
        total: apiTotal || resultList.length,
        totalPage: apiTotalPage,
        currentPage: apiCurrentPage,
        pageSize: apiPageSize,
        status: data.status,
        message: data.message,
      };
    } else {
      return {
        success: true,
        list: [],
        total: 0,
        totalPage: 0,
        currentPage: 1,
        pageSize: 0,
      };
    }
  }

  /**
   * 搜索房产信息
   * @param {Object} params 搜索参数
   * @param {string} params.sProjectName 项目名称
   * @param {string} params.sProjectAddress 项目地址
   * @param {string} params.sDeveloper 开发商
   * @param {string} params.sPresellNo 预售证号
   * @param {number} params.page 页码
   * @param {number} params.pageSize 每页数量
   */
  async searchProperties(params) {
    try {
      const {
        sProjectName = "",
        sProjectAddress = "",
        sDeveloper = "",
        sPresellNo = "",
        page = 1,
        pageSize = 10,
      } = params;

      console.log("搜索参数:", params);

      // 如果每页数量大于99，使用批量查询模式
      if (pageSize > 99) {
        console.log(`使用批量查询模式: 每页${pageSize}条，当前第${page}页`);
        return await this.batchSearchProperties(params, pageSize, page);
      }

      // 普通查询模式
      console.log(`使用普通查询模式: 每页${pageSize}条`);
      return await this.singleSearchAndProcess(params);
    } catch (error) {
      console.error("搜索房产信息出错:", error);

      // 根据错误类型返回不同的错误信息
      if (error.code === "ENOTFOUND") {
        throw new Error("网络连接失败，请检查网络设置");
      } else if (error.code === "ECONNABORTED") {
        throw new Error("请求超时，请稍后重试");
      } else if (error.response) {
        throw new Error(`服务器错误: ${error.response.status}`);
      } else {
        throw new Error(error.message || "查询失败，请稍后重试");
      }
    }
  }

  /**
   * 单次搜索并处理结果（普通查询模式）
   * @param {Object} params 搜索参数
   */
  async singleSearchAndProcess(params) {
    const {
      sProjectName = "",
      sProjectAddress = "",
      sDeveloper = "",
      sPresellNo = "",
      page = 1,
      pageSize = 10,
    } = params;

    // 构建查询参数
    const queryParams = new URLSearchParams({
      sProjectName: encodeURIComponent(sProjectName),
      sProjectAddress: encodeURIComponent(sProjectAddress),
      sDeveloper: encodeURIComponent(sDeveloper),
      sPresellNo: encodeURIComponent(sPresellNo),
      ValidateCode: this.generateValidateCode(),
      page: page.toString(),
      pageSize: pageSize.toString(),
    });

    const url = `${this.baseURL}?${queryParams}`;

    console.log("请求URL:", url);

    const response = await axios.get(url, {
      headers: this.headers,
      timeout: 10000,
      validateStatus: function (status) {
        return status < 500;
      },
    });

    if (response.status !== 200) {
      throw new Error(`HTTP错误: ${response.status}`);
    }

    const data = response.data;

    // 处理返回的数据
    if (data && typeof data === "object") {
      const resultList = data.list || data.data || [];

      // 为每个项目添加销售统计信息
      const processedList = resultList.map((item) => {
        const itemStats = this.calculateItemStatistics(item);
        return {
          ...item,
          soldCount: itemStats.soldCount,
          unsoldCount: itemStats.unsoldCount,
        };
      });

      // 计算总体统计
      const statistics = this.calculateStatistics(processedList);

      // 计算分页信息 - 使用API返回的正确字段
      console.log("原始API响应data对象:", {
        total: data.total,
        totalPage: data.totalPage,
        currentPage: data.currentPage,
        pageSize: data.pageSize,
        message: data.message,
        status: data.status,
      });

      const apiTotal = data.total;
      const apiTotalPages = data.totalPage;
      let totalRecords, totalPages, hasNext;

      if (
        apiTotal !== undefined &&
        apiTotal > 0 &&
        apiTotalPages !== undefined
      ) {
        // API提供了完整的分页信息
        totalRecords = apiTotal;
        totalPages = apiTotalPages;
        hasNext = params.page < totalPages;

        console.log(
          `分页计算(API提供): 总记录=${totalRecords}, 总页数=${totalPages}, 当前页=${params.page}, 有下一页=${hasNext}`
        );
      } else {
        // API没有提供总数，基于当前数据推断
        console.log(
          `分页计算(无总数): 当前页=${params.page}, 当前数据=${processedList.length}, 每页=${params.pageSize}`
        );

        // 基于当前页的数据判断总页数和下一页
        if (processedList.length === params.pageSize) {
          // 当前页数据满了，可能还有下一页 - 设定一个合理的总页数
          totalPages = Math.max(params.page + 1, params.page * 2); // 给一个较大的估计值
          hasNext = true;
          totalRecords = params.page * params.pageSize + 1; // 估算总数（+1表示可能还有下一页）
        } else if (
          processedList.length < params.pageSize &&
          processedList.length > 0
        ) {
          // 当前页数据不满，这是最后一页
          totalPages = params.page;
          hasNext = false;
          totalRecords =
            (params.page - 1) * params.pageSize + processedList.length;
        } else if (processedList.length === 0) {
          // 没有数据，可能查询条件过于严格或已经超出范围
          if (params.page > 1) {
            // 如果不是第一页且没有数据，说明已经超出了数据范围
            totalPages = params.page - 1;
            hasNext = false;
            totalRecords = (params.page - 1) * params.pageSize;
          } else {
            // 第一页就没有数据，说明真的没有数据
            totalPages = 1;
            hasNext = false;
            totalRecords = 0;
          }
        } else {
          // 异常情况，使用当前页作为总页数
          totalPages = params.page;
          hasNext = false;
          totalRecords = processedList.length;
        }

        console.log(
          `分页计算结果: 总记录=${totalRecords}, 总页数=${totalPages}, 有下一页=${hasNext}`
        );
      }

      return {
        success: true,
        list: processedList,
        total: totalRecords,
        page: params.page,
        pageSize: params.pageSize,
        totalPages: totalPages,
        hasNext: hasNext,
        hasPrev: params.page > 1,
        statistics: statistics,
      };
    } else {
      return {
        success: true,
        list: [],
        total: 0,
        page: params.page,
        pageSize: params.pageSize,
        totalPages: 0,
        hasNext: false,
        hasPrev: false,
        statistics: { soldCount: 0, unsoldCount: 0 },
      };
    }
  }

  /**
   * 计算单个房产项目的销售统计数据
   * @param {Object} item 单个房产项目数据
   */
  calculateItemStatistics(item) {
    // 模拟数据：实际项目中这些数据应该来自API
    // 这里我们基于现有字段来推算或使用默认值

    // 尝试从API数据中获取已售和未售套数
    const soldCount =
      item.houseSoldNum ||
      item.sSoldCount ||
      item.soldCount ||
      item.sSoldUnits ||
      item.soldUnits ||
      this.extractNumberFromField(item.sSoldInfo || item.soldInfo || "") ||
      0; // 如果没有数据则为0

    const unsoldCount =
      item.houseUnsaleNum ||
      item.sUnsoldCount ||
      item.unsoldCount ||
      item.sAvailableCount ||
      item.availableCount ||
      item.sUnsoldUnits ||
      item.unsoldUnits ||
      this.extractNumberFromField(item.sUnsoldInfo || item.unsoldInfo || "") ||
      0; // 如果没有数据则为0

    return {
      soldCount: parseInt(soldCount) || 0,
      unsoldCount: parseInt(unsoldCount) || 0,
    };
  }

  /**
   * 从文本字段中提取数字
   * @param {string} text 包含数字的文本
   */
  extractNumberFromField(text) {
    if (!text || typeof text !== "string") return 0;
    const match = text.match(/\d+/);
    return match ? parseInt(match[0]) : 0;
  }

  /**
   * 计算总体住宅销售统计数据
   * @param {Array} list 房产数据列表
   */
  calculateStatistics(list) {
    if (!Array.isArray(list)) {
      return { soldCount: 0, unsoldCount: 0 };
    }

    let totalSoldCount = 0;
    let totalUnsoldCount = 0;

    list.forEach((item) => {
      totalSoldCount += item.soldCount || 0;
      totalUnsoldCount += item.unsoldCount || 0;
    });

    return {
      soldCount: totalSoldCount,
      unsoldCount: totalUnsoldCount,
    };
  }

  /**
   * 格式化房产数据用于展示
   * @param {Array} list 房产数据列表
   */
  formatPropertyData(list) {
    if (!Array.isArray(list)) {
      return [];
    }

    return list.map((item) => ({
      projectName: item.sProjectName || item.projectName || "未知项目",
      projectAddress: item.sProjectAddress || item.projectAddress || "地址未知",
      developer: item.sDeveloper || item.developer || "开发商未知",
      presellNo: item.sPresellNo || item.presellNo || "预售证号未知",
      buildingName: item.sBuildingName || item.buildingName || "",
      unitPrice: item.sUnitPrice || item.unitPrice || "",
      area: item.sArea || item.area || "",
      rooms: item.sRooms || item.rooms || "",
      status: item.sStatus || item.status || "",
      updateTime: item.sUpdateTime || item.updateTime || "",
    }));
  }
}

module.exports = new PropertyService();
