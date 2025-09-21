// 移动端房产查询应用脚本

document.addEventListener("DOMContentLoaded", function () {
  // 获取表单元素
  const searchForm = document.getElementById("searchForm");
  const searchBtn = document.getElementById("searchBtn");

  // 表单提交处理
  if (searchForm) {
    searchForm.addEventListener("submit", function (e) {
      // 显示加载状态
      showLoading();

      // 表单验证
      const formData = new FormData(searchForm);
      const hasSearchCriteria = Array.from(formData.entries()).some(
        ([key, value]) => {
          return key !== "page" && key !== "pageSize" && value.trim() !== "";
        }
      );

      if (!hasSearchCriteria) {
        e.preventDefault();
        hideLoading();
        showMessage("请至少填写一个搜索条件", "warning");
        return false;
      }

      // 检查是否是大数据量查询
      const pageSize = parseInt(formData.get("pageSize")) || 10;
      if (pageSize > 99) {
        showMessage(
          `正在进行大数据量查询（${pageSize}条），请耐心等待...`,
          "info"
        );
      }
    });
  }

  // 显示加载状态
  function showLoading() {
    if (searchBtn) {
      searchBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 查询中...';
      searchBtn.disabled = true;
    }
    document.body.classList.add("loading");
  }

  // 隐藏加载状态
  function hideLoading() {
    if (searchBtn) {
      searchBtn.innerHTML = '<i class="fas fa-search"></i> 查询';
      searchBtn.disabled = false;
    }
    document.body.classList.remove("loading");
  }

  // 显示消息提示
  function showMessage(message, type = "info") {
    // 移除已存在的消息
    const existingMessage = document.querySelector(".message-toast");
    if (existingMessage) {
      existingMessage.remove();
    }

    // 创建消息元素
    const messageEl = document.createElement("div");
    messageEl.className = `message-toast message-${type}`;
    messageEl.innerHTML = `
            <i class="fas fa-${getIconByType(type)}"></i>
            <span>${message}</span>
            <button class="message-close" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        `;

    // 添加到页面
    document.body.appendChild(messageEl);

    // 自动消失
    setTimeout(() => {
      if (messageEl.parentElement) {
        messageEl.remove();
      }
    }, 5000);
  }

  // 根据消息类型获取图标
  function getIconByType(type) {
    const icons = {
      info: "info-circle",
      success: "check-circle",
      warning: "exclamation-triangle",
      error: "times-circle",
    };
    return icons[type] || "info-circle";
  }

  // 输入框焦点优化
  const inputs = document.querySelectorAll('input[type="text"]');
  inputs.forEach((input) => {
    input.addEventListener("focus", function () {
      this.parentElement.classList.add("focused");
    });

    input.addEventListener("blur", function () {
      this.parentElement.classList.remove("focused");
    });
  });

  // 防抖搜索建议（未来可扩展）
  function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  // 滚动优化
  let ticking = false;
  function updateScrollPosition() {
    // 可以添加滚动相关的优化逻辑
    ticking = false;
  }

  window.addEventListener("scroll", function () {
    if (!ticking) {
      requestAnimationFrame(updateScrollPosition);
      ticking = true;
    }
  });

  // 触摸事件优化（移动端）
  if ("ontouchstart" in window) {
    // 移动端特定优化
    document.body.classList.add("touch-device");

    // 防止双击缩放
    let lastTouchEnd = 0;
    document.addEventListener(
      "touchend",
      function (event) {
        const now = new Date().getTime();
        if (now - lastTouchEnd <= 300) {
          event.preventDefault();
        }
        lastTouchEnd = now;
      },
      false
    );
  }

  // 键盘事件处理
  document.addEventListener("keydown", function (e) {
    // Enter键快速搜索
    if (e.key === "Enter" && e.target.tagName === "INPUT") {
      const form = e.target.closest("form");
      if (form && form.id === "searchForm") {
        e.preventDefault();
        form.submit();
      }
    }
  });

  // 网络状态检测
  function handleOnlineStatus() {
    if (navigator.onLine) {
      showMessage("网络连接已恢复", "success");
    } else {
      showMessage("网络连接已断开，请检查网络设置", "error");
    }
  }

  window.addEventListener("online", handleOnlineStatus);
  window.addEventListener("offline", handleOnlineStatus);

  // 全局错误处理
  window.addEventListener("error", function (e) {
    console.error("页面错误:", e.error);
    showMessage("页面发生错误，请刷新页面重试", "error");
  });

  // 网络请求错误处理
  window.addEventListener("unhandledrejection", function (e) {
    console.error("未处理的Promise错误:", e.reason);
    showMessage("网络请求失败，请检查网络连接", "error");
  });

  // 页面可见性API - 处理页面切换
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      // 页面隐藏时的处理
      console.log("页面已隐藏");
    } else {
      // 页面可见时的处理
      console.log("页面已显示");
    }
  });

  // 表单数据本地存储（可选功能）
  function saveFormData() {
    const formData = new FormData(searchForm);
    const data = {};
    for (let [key, value] of formData.entries()) {
      if (key !== "page") {
        // 不保存页码
        data[key] = value;
      }
    }
    localStorage.setItem("searchFormData", JSON.stringify(data));
  }

  function loadFormData() {
    try {
      const savedData = localStorage.getItem("searchFormData");
      if (savedData) {
        const data = JSON.parse(savedData);
        Object.keys(data).forEach((key) => {
          const input = document.querySelector(`[name="${key}"]`);
          if (input && !input.value) {
            // 只在字段为空时填充
            input.value = data[key];
          }
        });
      }
    } catch (error) {
      console.log("加载保存的表单数据失败:", error);
    }
  }

  // 在表单提交时保存数据
  if (searchForm) {
    searchForm.addEventListener("submit", saveFormData);
    // 页面加载时尝试恢复数据
    loadFormData();
  }

  // PWA支持检测
  if ("serviceWorker" in navigator) {
    // 可以在这里注册Service Worker
    console.log("支持PWA功能");
  }

  // 列表展开/折叠功能（全局函数）
  window.togglePropertyList = function () {
    console.log("togglePropertyList 被调用");

    const hiddenCards = document.querySelectorAll(".property-card-hidden");
    const toggleBtn = document.getElementById("expandToggleBtn");

    if (!toggleBtn) {
      console.error("找不到展开按钮");
      return;
    }

    const expandText = toggleBtn.querySelector(".toggle-text");
    const collapseText = toggleBtn.querySelector(".toggle-text-collapse");
    const chevronIcon = toggleBtn.querySelector("i");

    const isExpanded = toggleBtn.classList.contains("expanded");

    console.log("当前状态:", isExpanded ? "已展开" : "已折叠");
    console.log("隐藏的卡片数量:", hiddenCards.length);

    if (!isExpanded) {
      // 展开
      console.log("开始展开...");
      hiddenCards.forEach((card, index) => {
        setTimeout(() => {
          card.style.display = "block";
          card.classList.add("property-card-show");
          card.classList.remove("property-card-hidden");
        }, index * 50); // 逐个展开动画
      });

      // 更新按钮状态
      toggleBtn.classList.add("expanded");
      if (expandText) expandText.style.display = "none";
      if (collapseText) collapseText.style.display = "inline";
      if (chevronIcon) chevronIcon.style.transform = "rotate(180deg)";

      // 滚动到按钮位置
      setTimeout(() => {
        toggleBtn.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, hiddenCards.length * 50);
    } else {
      // 折叠
      console.log("开始折叠...");
      const allCards = document.querySelectorAll(".property-card");
      const cardsToHide = Array.from(allCards).slice(5);

      cardsToHide.reverse().forEach((card, index) => {
        setTimeout(() => {
          card.classList.add("property-card-hidden");
          card.classList.remove("property-card-show");
          setTimeout(() => {
            card.style.display = "none";
          }, 300); // 等待动画完成后隐藏
        }, index * 30); // 逐个折叠动画
      });

      // 更新按钮状态
      toggleBtn.classList.remove("expanded");
      if (expandText) expandText.style.display = "inline";
      if (collapseText) collapseText.style.display = "none";
      if (chevronIcon) chevronIcon.style.transform = "rotate(0deg)";

      // 滚动到第5个卡片位置
      setTimeout(() => {
        const fifthCard = document.querySelector(".property-card:nth-child(5)");
        if (fifthCard) {
          fifthCard.scrollIntoView({
            behavior: "smooth",
            block: "end",
          });
        }
      }, 200);
    }
  };

  // 初始化展开按钮
  const initExpandButton = function () {
    const allCards = document.querySelectorAll(".property-card");
    const toggleContainer = document.querySelector(".expand-toggle-container");
    const toggleBtn = document.getElementById("expandToggleBtn");

    console.log("初始化展开按钮, 卡片总数:", allCards.length);

    if (allCards.length <= 5 && toggleContainer) {
      toggleContainer.style.display = "none";
    }

    // 为展开按钮添加键盘支持
    if (toggleBtn) {
      toggleBtn.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          window.togglePropertyList();
        }
      });

      // 添加点击事件作为备用
      toggleBtn.addEventListener("click", function (e) {
        e.preventDefault();
        window.togglePropertyList();
      });
    }
  };

  // 延迟初始化，确保DOM完全加载
  setTimeout(initExpandButton, 100);

  // 回到顶部按钮功能
  window.scrollToTop = function () {
    console.log("回到顶部按钮被点击");

    try {
      // 方法1: 使用现代API
      if (window.scrollTo && "behavior" in document.documentElement.style) {
        window.scrollTo({
          top: 0,
          left: 0,
          behavior: "smooth",
        });
      }
      // 方法2: 兼容性方案
      else if (window.scrollTo) {
        window.scrollTo(0, 0);
      }
      // 方法3: 直接设置滚动位置
      else {
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      }

      console.log("滚动命令已执行");
    } catch (error) {
      console.error("滚动出错:", error);
      // 最终备用方案
      try {
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      } catch (e) {
        console.error("备用滚动方案也失败:", e);
      }
    }
  };

  // 监听滚动事件，控制回到顶部按钮显示
  let scrollTimer = null;
  window.addEventListener("scroll", function () {
    if (scrollTimer) {
      clearTimeout(scrollTimer);
    }

    scrollTimer = setTimeout(function () {
      const backToTopBtn = document.getElementById("backToTop");
      const scrollTop =
        window.pageYOffset || document.documentElement.scrollTop;

      if (backToTopBtn) {
        if (scrollTop > 300) {
          backToTopBtn.classList.add("show");
        } else {
          backToTopBtn.classList.remove("show");
        }
      }
    }, 100); // 防抖处理
  });

  // 初始化回到顶部按钮
  const initBackToTopButton = function () {
    const backToTopBtn = document.getElementById("backToTop");
    if (backToTopBtn) {
      console.log("找到回到顶部按钮，正在初始化...");

      // 添加点击事件（作为onclick的备用）
      backToTopBtn.addEventListener("click", function (e) {
        e.preventDefault();
        console.log("通过事件监听器触发回到顶部");
        window.scrollToTop();
      });

      // 添加键盘支持
      backToTopBtn.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          console.log("通过键盘触发回到顶部");
          window.scrollToTop();
        }
      });

      // 添加属性
      backToTopBtn.setAttribute("tabindex", "0");
      backToTopBtn.setAttribute("aria-label", "回到顶部");
      backToTopBtn.setAttribute("title", "回到顶部");

      console.log("回到顶部按钮初始化完成");
    } else {
      console.error("未找到回到顶部按钮元素");
    }
  };

  // 延迟初始化回到顶部按钮
  setTimeout(initBackToTopButton, 200);

  // 添加全局测试函数
  window.testScrollToTop = function () {
    console.log("手动测试回到顶部功能");
    window.scrollToTop();
  };

  // 初始化完成提示
  console.log("广州房产查询应用初始化完成");
  console.log("可以在控制台输入 testScrollToTop() 来手动测试回到顶部功能");
});

// 全局错误处理
window.addEventListener("error", function (e) {
  console.error("页面错误:", e.error);
  // 可以添加错误上报逻辑
});

// 未处理的Promise错误
window.addEventListener("unhandledrejection", function (e) {
  console.error("未处理的Promise错误:", e.reason);
  e.preventDefault(); // 防止错误在控制台显示
});
