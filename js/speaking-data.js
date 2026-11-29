/* BT TOEIC — Speaking 30s Reflex Question Bank (6 Categories • 52 Prompts incl. Software .NET & AWS) */
window.BT_TOEIC_SPEAKING_DATA = {
  categories: [
    {
      id: "software",
      name: "Software",
      description: "Phản xạ tiếng Anh chuyên ngành .NET Backend, kiến trúc hệ thống & AWS Cloud",
      color: "#6366f1"
    },
    {
      id: "work-interview",
      name: "Công việc & Phỏng vấn",
      description: "Trả lời phỏng vấn, giới thiệu bản thân và tình huống công sở",
      color: "#4f46e5"
    },
    {
      id: "daily-life",
      name: "Giao tiếp hằng ngày",
      description: "Thói quen, sở thích, giải trí và cuộc sống thường nhật",
      color: "#10b981"
    },
    {
      id: "travel-places",
      name: "Du lịch & Địa điểm",
      description: "Kể về chuyến đi, quê hương và trải nghiệm khám phá",
      color: "#0ea5e9"
    },
    {
      id: "toeic-opinion",
      name: "Quan điểm (TOEIC Speaking)",
      description: "Nêu quan điểm và lập luận ngắn gọn trong 30–60 giây",
      color: "#f59e0b"
    },
    {
      id: "real-scenarios",
      name: "Tình huống thực tế",
      description: "Xử lý vấn đề, từ chối khéo, gọi điện và giao tiếp khách hàng",
      color: "#ec4899"
    }
  ],

  prompts: [
    /* ======================================================================
       Software — .NET Backend, System Design & AWS Cloud (22 Prompts)
       ====================================================================== */
    {
      id: "sp-sw1",
      categoryId: "software",
      tag: ".NET / C#",
      level: "B1-B2",
      question: "What is the difference between synchronous and asynchronous programming in .NET, and when should you use async/await?",
      viHint: "Phân biệt lập trình đồng bộ (sync) và bất đồng bộ (async) trong .NET; khi nào nên dùng async/await?",
      keywords: ["blocking", "non-blocking", "thread pool", "I/O-bound", "scalability"],
      sampleAnswer:
        "In synchronous programming, a thread executes tasks one by one and gets blocked while waiting for slow operations like a database query or an HTTP call. In contrast, asynchronous programming using async and await in .NET is non-blocking. When an I/O-bound operation starts, the thread is released back to the thread pool to handle other incoming requests. Once the task finishes, execution resumes seamlessly. Using async and await dramatically improves API scalability under heavy traffic."
    },
    {
      id: "sp-sw2",
      categoryId: "software",
      tag: ".NET / C#",
      level: "B1-B2",
      question: "In ASP.NET Core, what is middleware and how does the HTTP request pipeline work?",
      viHint: "Middleware trong ASP.NET Core là gì và luồng xử lý HTTP request pipeline hoạt động ra sao?",
      keywords: ["request pipeline", "order matters", "short-circuit", "next delegate", "cross-cutting"],
      sampleAnswer:
        "Middleware in ASP.NET Core is software assembled into an HTTP request pipeline to handle requests and responses. Each middleware component can inspect or modify an incoming request, call the next delegate to pass control forward, and also run logic on the way back out. It's ideal for cross-cutting concerns like authentication, logging, CORS, and global error handling. Registration order matters a lot, because a middleware can also short-circuit the pipeline — for example, returning a 401 Unauthorized early."
    },
    {
      id: "sp-sw3",
      categoryId: "software",
      tag: ".NET / C#",
      level: "B1-B2",
      question: "Can you explain the difference between Transient, Scoped, and Singleton lifetimes in .NET Dependency Injection?",
      viHint: "Phân biệt 3 vòng đời Dependency Injection trong .NET: Transient, Scoped và Singleton.",
      keywords: ["new instance", "per HTTP request", "application lifetime", "DbContext", "thread-safe"],
      sampleAnswer:
        "In .NET Dependency Injection, Transient creates a brand-new instance every single time a service is requested — great for lightweight, stateless helpers. Scoped creates one instance per HTTP request and shares it across that entire request, which is why Entity Framework DbContext is always registered as Scoped. Singleton creates only one shared instance for the entire application lifetime, so it's useful for configuration or in-memory caches, as long as it is thread-safe."
    },
    {
      id: "sp-sw4",
      categoryId: "software",
      tag: ".NET / C#",
      level: "B1-B2",
      question: "When working with Entity Framework Core, what is the difference between IEnumerable and IQueryable?",
      viHint: "Trong EF Core, IEnumerable khác gì IQueryable và tại sao chọn sai lại ảnh hưởng hiệu năng?",
      keywords: ["in-memory", "expression tree", "SQL query", "database side", "filtering"],
      sampleAnswer:
        "The main difference is where the filtering happens. IQueryable builds an expression tree that Entity Framework translates into a SQL query, so filtering, sorting, and paging execute on the database side and only the needed rows are returned. IEnumerable, on the other hand, executes in-memory on the application server. If you convert a large table to IEnumerable too early, you accidentally pull all records from the database into memory, which severely hurts performance."
    },
    {
      id: "sp-sw5",
      categoryId: "software",
      tag: ".NET / C#",
      level: "B1-B2",
      question: "What is the difference between value types and reference types in C#?",
      viHint: "Phân biệt kiểu giá trị (value type) và kiểu tham chiếu (reference type) trong C#.",
      keywords: ["stack", "heap", "copy of the value", "memory address", "garbage collector"],
      sampleAnswer:
        "In C#, value types such as int, bool, DateTime, and structs store their actual data directly, typically on the stack, and assigning them to another variable creates an independent copy of the value. Reference types like classes, strings, and lists store a pointer to an object allocated on the managed heap. When you pass a reference type, both variables point to the same memory address, and the garbage collector cleans up heap objects once nothing references them."
    },
    {
      id: "sp-sw6",
      categoryId: "software",
      tag: ".NET / C#",
      level: "B2-C1",
      question: "What is the N+1 query problem in Entity Framework Core, and how do you prevent it?",
      viHint: "Lỗi N+1 query trong Entity Framework Core là gì và cách khắc phục?",
      keywords: ["lazy loading", "round trips", "eager loading", "Include", "projection"],
      sampleAnswer:
        "The N+1 query problem happens when your code runs one query to fetch N parent records, and then accidentally executes N separate queries inside a loop to load related child data — often due to lazy loading. That creates dozens or hundreds of unnecessary database round trips. In EF Core, I prevent this by using eager loading with Include, or even better, projecting directly into a lightweight DTO with Select so only the required columns are fetched in a single SQL query."
    },
    {
      id: "sp-sw7",
      categoryId: "software",
      tag: ".NET / C#",
      level: "B1-B2",
      question: "How do you handle global exceptions and logging in an ASP.NET Core Web API?",
      viHint: "Bạn xử lý lỗi tập trung (global exception handling) và logging trong ASP.NET Core API như thế nào?",
      keywords: ["centralized", "middleware", "ProblemDetails", "structured logging", "correlation ID"],
      sampleAnswer:
        "Instead of wrapping every controller action in repetitive try-catch blocks, I use centralized exception handling via custom middleware or IExceptionHandler in modern .NET. It catches unhandled exceptions, logs full context using structured logging like Serilog with a correlation ID, and returns a clean, standardized ProblemDetails JSON response. That keeps stack traces hidden from clients in production while giving developers everything they need to debug quickly."
    },
    {
      id: "sp-sw8",
      categoryId: "software",
      tag: ".NET / C#",
      level: "B2-C1",
      question: "How do you structure a .NET backend project to keep it clean, testable, and maintainable?",
      viHint: "Bạn tổ chức cấu trúc dự án .NET backend ra sao để dễ test và bảo trì?",
      keywords: ["separation of concerns", "Clean Architecture", "domain logic", "interfaces", "unit testing"],
      sampleAnswer:
        "I follow separation of concerns — typically using Clean Architecture or a well-defined layered architecture. Core business rules and domain entities stay independent at the center, while infrastructure details like databases, email, or AWS SDK calls live in outer layers behind interfaces. Controllers stay thin and only handle HTTP mapping and validation. Because dependencies point inward, we can easily mock external services and write fast, reliable unit tests."
    },

    /* Backend & Architecture */
    {
      id: "sp-sw9",
      categoryId: "software",
      tag: "Backend & API",
      level: "B1-B2",
      question: "What is the difference between authentication and authorization, and how does JWT work?",
      viHint: "Phân biệt Authentication và Authorization; cơ chế hoạt động của JWT như thế nào?",
      keywords: ["identity", "permissions", "stateless", "digital signature", "claims"],
      sampleAnswer:
        "Authentication verifies who the user is — for example, checking their email and password at login. Authorization determines what that authenticated user is allowed to do based on roles or policies. With JWT, after login the server issues a signed token containing user claims like ID and role. The client sends that token in the Authorization header on each request, and the backend verifies its digital signature statelessly without hitting the database every time."
    },
    {
      id: "sp-sw10",
      categoryId: "software",
      tag: "Backend & API",
      level: "B1-B2",
      question: "How do you design a good RESTful API, and which HTTP status codes matter most?",
      viHint: "Nguyên tắc thiết kế REST API chuẩn và các mã trạng thái HTTP quan trọng bạn thường dùng?",
      keywords: ["resource-based", "HTTP verbs", "pagination", "idempotent", "status codes"],
      sampleAnswer:
        "A clean REST API uses clear, plural, resource-based URLs and proper HTTP verbs like GET, POST, PUT, PATCH, and DELETE. I also include versioning, pagination for list endpoints, and consistent validation error formats. For status codes, I use 200 or 201 for success, 400 for invalid input, 401 when unauthenticated, 403 when forbidden, 404 when not found, and 500 only for unexpected server errors."
    },
    {
      id: "sp-sw11",
      categoryId: "software",
      tag: "Backend & API",
      level: "B2-C1",
      question: "When should you add Redis caching to a backend system, and how do you deal with stale data?",
      viHint: "Khi nào nên dùng Redis cache cho backend và xử lý vấn đề dữ liệu cũ (cache invalidation) ra sao?",
      keywords: ["read-heavy", "latency", "cache-aside", "TTL", "invalidation"],
      sampleAnswer:
        "I introduce Redis caching for read-heavy data that rarely changes or is expensive to compute, such as product catalogs, user permissions, or dashboard stats. Using the cache-aside pattern, the API checks Redis first to cut latency and reduce database load. To avoid stale data, I combine a sensible TTL expiration with explicit cache invalidation whenever the underlying record is updated or deleted."
    },
    {
      id: "sp-sw12",
      categoryId: "software",
      tag: "Backend & API",
      level: "B2-C1",
      question: "How does a database index speed up queries, and what are the downsides of creating too many indexes?",
      viHint: "Index trong database giúp tăng tốc truy vấn ra sao và nhược điểm khi tạo quá nhiều index là gì?",
      keywords: ["full table scan", "B-tree", "read performance", "write overhead", "storage"],
      sampleAnswer:
        "A database index — usually structured as a B-tree — works like the index at the back of a book. It lets the database engine locate matching rows directly instead of performing a slow full table scan, which dramatically improves read performance on WHERE, JOIN, and ORDER BY clauses. However, every index adds storage space and write overhead, because INSERT, UPDATE, and DELETE operations must also keep all indexes updated."
    },
    {
      id: "sp-sw13",
      categoryId: "software",
      tag: "Backend & API",
      level: "B2-C1",
      question: "Why do backend engineers use message queues instead of calling another service directly over HTTP?",
      viHint: "Tại sao hệ thống backend lại dùng message queue thay vì gọi HTTP trực tiếp giữa các service?",
      keywords: ["decoupling", "asynchronous", "traffic spikes", "retry", "fault tolerance"],
      sampleAnswer:
        "Message queues decouple services so the producer doesn't have to wait for the consumer to finish heavy work — like sending emails, generating PDFs, or processing orders. They absorb sudden traffic spikes by buffering messages safely, and they improve fault tolerance because if the downstream service goes down temporarily, messages stay in the queue and can be retried automatically once it recovers."
    },
    {
      id: "sp-sw14",
      categoryId: "software",
      tag: "Backend & API",
      level: "B2-C1",
      question: "What does idempotency mean in API design, and why is it crucial for payment or order endpoints?",
      viHint: "Tính Idempotency (lũy đẳng) trong thiết kế API là gì và tại sao nó cực kỳ quan trọng với API thanh toán/đặt hàng?",
      keywords: ["same result", "duplicate requests", "idempotency key", "network retry", "consistency"],
      sampleAnswer:
        "Idempotency means that making the exact same API request multiple times produces the same final result as making it once. In real networks, timeouts happen and clients automatically retry requests. For a payment or order creation API, without idempotency a retry could charge the customer twice. We prevent this by requiring a unique idempotency key from the client and storing the processed result so duplicate requests safely return the original response."
    },

    /* AWS Cloud Engineering */
    {
      id: "sp-sw15",
      categoryId: "software",
      tag: "AWS Cloud",
      level: "B1-B2",
      question: "What are the main functions of AWS EC2 and AWS S3, and how do they work together?",
      viHint: "Chức năng chính của AWS EC2 và S3 là gì? Hai dịch vụ này thường phối hợp với nhau như thế nào?",
      keywords: ["virtual servers", "compute", "object storage", "durability", "static assets"],
      sampleAnswer:
        "AWS EC2 provides resizable virtual servers in the cloud where you run your compute workloads — such as hosting a .NET Web API or background worker with full OS control. AWS S3, on the other hand, is highly scalable object storage designed for storing files like images, videos, backups, and static web assets with eleven nines of durability. In a typical app, EC2 runs the backend logic while S3 stores user uploads, often served faster through CloudFront."
    },
    {
      id: "sp-sw16",
      categoryId: "software",
      tag: "AWS Cloud",
      level: "B2-C1",
      question: "How do you choose between AWS EC2, ECS, and AWS Lambda for hosting a .NET backend?",
      viHint: "Khi nào nên deploy backend .NET lên EC2, khi nào dùng ECS (Docker) và khi nào dùng Lambda?",
      keywords: ["full control", "containers", "serverless", "cold start", "pay-per-use"],
      sampleAnswer:
        "I choose EC2 when I need full OS-level control or have steady, predictable workloads with legacy dependencies. I prefer ECS — especially with Fargate — for modern Dockerized .NET microservices because it handles container orchestration and scaling without managing servers. AWS Lambda is best for event-driven, short-lived, or spiky tasks like processing S3 uploads or SQS messages, since it's serverless and pay-per-use, though we watch out for cold starts."
    },
    {
      id: "sp-sw17",
      categoryId: "software",
      tag: "AWS Cloud",
      level: "B1-B2",
      question: "When would you choose Amazon RDS versus Amazon DynamoDB for a backend application?",
      viHint: "Khi nào nên chọn Amazon RDS (SQL) và khi nào chọn DynamoDB (NoSQL) trên AWS?",
      keywords: ["relational", "ACID transactions", "complex joins", "key-value", "single-digit millisecond"],
      sampleAnswer:
        "I choose Amazon RDS — like PostgreSQL or SQL Server — when the application needs structured relational data, complex joins, reporting queries, and strict ACID transactions, such as accounting or e-commerce orders. I pick DynamoDB when we have well-defined key-value access patterns and need massive horizontal scale with single-digit millisecond latency, like user sessions, shopping carts, or high-volume activity logs."
    },
    {
      id: "sp-sw18",
      categoryId: "software",
      tag: "AWS Cloud",
      level: "B2-C1",
      question: "What is the difference between Amazon SQS and Amazon SNS, and how are they often combined?",
      viHint: "Phân biệt Amazon SQS và Amazon SNS; mô hình kết hợp (fan-out) giữa hai dịch vụ này là gì?",
      keywords: ["pub/sub", "point-to-point", "fan-out pattern", "dead-letter queue", "decouple"],
      sampleAnswer:
        "Amazon SNS is a publish-subscribe notification service that pushes a message immediately to multiple subscribers at once. Amazon SQS is a managed message queue where consumers pull messages at their own pace, with built-in retries and dead-letter queues for failed messages. In production, we frequently combine them in the fan-out pattern: a service publishes one event to an SNS topic, which delivers copies to multiple independent SQS queues for billing, analytics, and email workers."
    },
    {
      id: "sp-sw19",
      categoryId: "software",
      tag: "AWS Cloud",
      level: "B1-B2",
      question: "What is AWS IAM, and why should you use IAM Roles instead of hardcoding access keys in your .NET code?",
      viHint: "AWS IAM là gì? Tại sao nên dùng IAM Role thay vì hardcode Access Key / Secret Key trong code .NET?",
      keywords: ["least privilege", "temporary credentials", "security risk", "automatic rotation", "instance profile"],
      sampleAnswer:
        "AWS IAM controls who is authenticated and authorized to access AWS resources, following the principle of least privilege. Hardcoding long-term access keys in config files or source code is a huge security risk because keys can accidentally leak in Git repositories. Instead, attaching an IAM Role to an EC2 instance, ECS task, or Lambda function lets the AWS SDK automatically fetch short-lived temporary credentials with automatic rotation."
    },
    {
      id: "sp-sw20",
      categoryId: "software",
      tag: "AWS Cloud",
      level: "B2-C1",
      question: "In an AWS VPC, why do we place databases in private subnets and load balancers in public subnets?",
      viHint: "Trong AWS VPC, tại sao đặt database trong private subnet còn Load Balancer ở public subnet?",
      keywords: ["internet gateway", "attack surface", "security groups", "NAT gateway", "defense in depth"],
      sampleAnswer:
        "Placing the Application Load Balancer in public subnets with an Internet Gateway allows users to reach our app securely over HTTPS. Meanwhile, keeping backend servers and RDS databases in private subnets means they have no direct public IP exposure, which dramatically reduces the attack surface. Using strict security groups and a NAT gateway for outbound updates gives us proper defense in depth."
    },
    {
      id: "sp-sw21",
      categoryId: "software",
      tag: "AWS Cloud",
      level: "B1-B2",
      question: "How do an Application Load Balancer and Auto Scaling Group work together to keep an API highly available?",
      viHint: "Application Load Balancer (ALB) và Auto Scaling Group phối hợp thế nào để hệ thống chịu tải và sẵn sàng cao?",
      keywords: ["distribute traffic", "health checks", "Availability Zones", "scale out", "high availability"],
      sampleAnswer:
        "The Application Load Balancer sits in front of our backend instances, distributes incoming HTTP traffic evenly across multiple Availability Zones, and continuously runs health checks so unhealthy instances stop receiving requests immediately. Meanwhile, the Auto Scaling Group monitors metrics like CPU or request count — automatically scaling out by launching new instances during peak traffic and scaling back in at night to save costs."
    },
    {
      id: "sp-sw22",
      categoryId: "software",
      tag: "AWS Cloud",
      level: "B1-B2",
      question: "How do you monitor a production .NET API on AWS and troubleshoot issues using CloudWatch?",
      viHint: "Bạn giám sát API .NET trên môi trường production AWS và điều tra lỗi bằng CloudWatch như thế nào?",
      keywords: ["CloudWatch Logs", "metrics", "alarms", "5xx errors", "latency"],
      sampleAnswer:
        "In production, I stream structured JSON logs from our .NET app into CloudWatch Logs so I can filter quickly by request ID or error level using Logs Insights. I also track key metrics like 5xx error rates, p95 latency, CPU usage, and database connections. Finally, I set up CloudWatch Alarms connected to SNS or Slack so the team gets alerted proactively before users even report an outage."
    },

    /* Work & Interview */
    {
      id: "sp-w1",
      categoryId: "work-interview",
      level: "A2-B1",
      question: "Tell me about yourself and what you currently do for work or study.",
      viHint: "Hãy giới thiệu ngắn gọn về bản thân và công việc hoặc việc học hiện tại của bạn.",
      keywords: ["Currently", "I'm responsible for", "In my free time", "My goal is"],
      sampleAnswer:
        "Hi, I'm currently working in an office environment where I coordinate daily tasks and collaborate closely with my team. Over the past year, I've focused on improving my English communication skills so I can handle international projects more confidently. In my free time, I enjoy reading and practicing speaking every day. My goal is to grow into a stronger, more independent professional."
    },
    {
      id: "sp-w2",
      categoryId: "work-interview",
      level: "B1-B2",
      question: "What is one of your biggest strengths at work, and can you give a quick example?",
      viHint: "Điểm mạnh lớn nhất của bạn trong công việc là gì? Hãy nêu một ví dụ ngắn.",
      keywords: ["One of my strengths", "For example", "As a result", "Stay organized"],
      sampleAnswer:
        "One of my biggest strengths is staying organized under pressure. For example, last month my team had two overlapping deadlines in the same week. I broke the tasks into clear daily milestones and checked in with everyone each morning. As a result, we finished both deliverables a day early without unnecessary stress."
    },
    {
      id: "sp-w3",
      categoryId: "work-interview",
      level: "B1-B2",
      question: "Do you prefer working in a team or working independently? Explain why.",
      viHint: "Bạn thích làm việc nhóm hay làm việc độc lập hơn? Giải thích lý do.",
      keywords: ["In my opinion", "On the one hand", "However", "Collaborate"],
      sampleAnswer:
        "In my opinion, I enjoy a balance of both, though I slightly prefer working in a small team. On the one hand, working independently helps me focus deeply on detailed tasks. However, collaborating with teammates brings fresh ideas and catches mistakes faster. When everyone shares clear goals, teamwork produces much better results."
    },
    {
      id: "sp-w4",
      categoryId: "work-interview",
      level: "B1-B2",
      question: "How do you usually handle stress or tight deadlines at work?",
      viHint: "Bạn thường xử lý áp lực hoặc deadline gấp trong công việc như thế nào?",
      keywords: ["First of all", "Prioritize", "Step by step", "Keep calm"],
      sampleAnswer:
        "Whenever I face a tight deadline, first of all I take a quick breath to keep calm instead of panicking. Next, I list everything that needs to be done and prioritize the most urgent tasks. I work step by step, eliminate distractions, and communicate early if I need support. That approach always keeps me on track."
    },
    {
      id: "sp-w5",
      categoryId: "work-interview",
      level: "B1-B2",
      question: "Where do you see yourself in three years professionally?",
      viHint: "Bạn hình dung sự nghiệp của mình trong 3 năm tới sẽ như thế nào?",
      keywords: ["In the next three years", "Develop my skills", "Take on more responsibility", "Contribute"],
      sampleAnswer:
        "In the next three years, I hope to develop my technical and communication skills to a much higher level. I want to take on more responsibility, possibly leading small projects and mentoring newer teammates. Most importantly, I want to be in a role where I continuously learn and contribute real value to the company."
    },
    {
      id: "sp-w6",
      categoryId: "work-interview",
      level: "B2-C1",
      question: "Describe a recent challenge or mistake you faced and what you learned from it.",
      viHint: "Kể về một thử thách hoặc sai sót gần đây và bài học bạn rút ra được.",
      keywords: ["Recently", "At first", "I realized that", "Since then"],
      sampleAnswer:
        "Recently, I underestimated how long a report would take because I didn't double-check the raw data first. At first I felt frustrated, because I had to stay late to fix the numbers. I realized that spending ten minutes verifying requirements upfront saves hours later. Since then, I always review inputs carefully before starting."
    },

    /* Daily Life */
    {
      id: "sp-d1",
      categoryId: "daily-life",
      level: "A2-B1",
      question: "Describe your typical morning routine on a weekday.",
      viHint: "Mô tả thói quen buổi sáng điển hình của bạn vào ngày đi làm / đi học.",
      keywords: ["Usually", "After that", "Before heading out", "Helps me"],
      sampleAnswer:
        "I usually wake up around six thirty and drink a big glass of water right away. After that, I stretch for ten minutes and review a few English vocabulary words while having breakfast and coffee. Before heading out, I quickly check my to-do list for the day. Having a calm morning really helps me stay productive."
    },
    {
      id: "sp-d2",
      categoryId: "daily-life",
      level: "A2-B1",
      question: "What do you usually do to unwind after a long and tiring day?",
      viHint: "Bạn thường làm gì để thư giãn sau một ngày dài mệt mỏi?",
      keywords: ["After a long day", "I like to", "It helps me", "Recharge"],
      sampleAnswer:
        "After a long day, I like to put my phone aside for a bit and take a warm shower. Then I either go for a short walk outside or watch a light YouTube video in English. Listening to calm music before bed also helps me clear my mind and recharge for the next morning."
    },
    {
      id: "sp-d3",
      categoryId: "daily-life",
      level: "A2-B1",
      question: "Tell me about a hobby you enjoy and how you got started with it.",
      viHint: "Kể về một sở thích của bạn và cơ duyên bạn bắt đầu với nó.",
      keywords: ["I've been into", "A few years ago", "What I love most", "Whenever I have time"],
      sampleAnswer:
        "I've been really into photography and short videos for a few years now. I started just by taking pictures of street food and sunsets on my phone. What I love most is capturing small everyday moments that people normally walk past. Whenever I have free time on weekends, I love exploring new neighborhoods with my camera."
    },
    {
      id: "sp-d4",
      categoryId: "daily-life",
      level: "A2-B1",
      question: "Do you prefer cooking at home or eating out at restaurants? Why?",
      viHint: "Bạn thích tự nấu ăn ở nhà hay ăn ngoài nhà hàng hơn? Tại sao?",
      keywords: ["Generally speaking", "Healthier", "On weekends", "Save money"],
      sampleAnswer:
        "Generally speaking, I prefer cooking at home during the week because it's healthier and helps me save money. I can control the ingredients and keep my meals simple. However, on weekends I love eating out with friends to try new dishes and enjoy a lively atmosphere without worrying about washing dishes."
    },
    {
      id: "sp-d5",
      categoryId: "daily-life",
      level: "B1-B2",
      question: "How has technology changed the way you learn new things?",
      viHint: "Công nghệ đã thay đổi cách bạn học những điều mới như thế nào?",
      keywords: ["Nowadays", "Thanks to", "Much easier", "At my own pace"],
      sampleAnswer:
        "Nowadays, learning feels completely different compared to ten years ago. Thanks to smartphones, flashcards, and online videos, it's much easier to study anywhere — even for five minutes while waiting for coffee. I can replay audio as many times as I want and practice at my own pace, which keeps me consistent."
    },
    {
      id: "sp-d6",
      categoryId: "daily-life",
      level: "A2-B1",
      question: "What kind of music, movies, or podcasts do you enjoy listening to?",
      viHint: "Bạn thích thể loại nhạc, phim hoặc podcast nào nhất?",
      keywords: ["I'm a big fan of", "Depending on my mood", "Not only", "Relaxing"],
      sampleAnswer:
        "I'm a big fan of English podcasts and acoustic music. Depending on my mood, I listen to upbeat pop songs while exercising, or relaxing instrumental tracks when I'm studying. Watching slice-of-life movies and podcasts is not only entertaining, it also helps me pick up natural everyday expressions."
    },

    /* Travel & Places */
    {
      id: "sp-t1",
      categoryId: "travel-places",
      level: "A2-B1",
      question: "Describe a memorable trip you took and what made it unforgettable.",
      viHint: "Kể về một chuyến đi đáng nhớ của bạn và điều gì làm nó khó quên.",
      keywords: ["One of my favorite trips", "The highlight was", "The local food", "Unforgettable"],
      sampleAnswer:
        "One of my favorite trips was visiting Da Lat with close friends. The cool weather and pine forests felt so refreshing compared to the busy city. The highlight was waking up early to watch the sunrise over the hills and trying hot soy milk at the night market. The friendly locals and delicious food made the whole trip unforgettable."
    },
    {
      id: "sp-t2",
      categoryId: "travel-places",
      level: "A2-B1",
      question: "If you could travel to any country next year, where would you go and why?",
      viHint: "Nếu năm sau được đi du lịch bất kỳ quốc gia nào, bạn sẽ chọn đâu và vì sao?",
      keywords: ["If I had the chance", "I'd love to visit", "Famous for", "Experience the culture"],
      sampleAnswer:
        "If I had the chance, I'd love to visit Japan next autumn. It's famous for its stunning scenery, polite culture, and incredible cuisine. I'd like to explore historic temples in Kyoto, ride the bullet train, and experience the culture firsthand. It would also be a great chance to practice speaking English with other international travelers."
    },
    {
      id: "sp-t3",
      categoryId: "travel-places",
      level: "B1-B2",
      question: "Do you prefer traveling alone or with a group of friends? Why?",
      viHint: "Bạn thích đi du lịch một mình hay đi cùng nhóm bạn hơn?",
      keywords: ["Both have", "More flexible", "Share memories", "Depends on"],
      sampleAnswer:
        "I think both styles have their own charm, and it really depends on the destination. Traveling alone is much more flexible because you can change your schedule anytime. Still, I usually prefer traveling with two or three close friends, since sharing memories, splitting costs, and laughing over meals makes the journey twice as fun."
    },
    {
      id: "sp-t4",
      categoryId: "travel-places",
      level: "A2-B1",
      question: "What is one place in your city that you would recommend to a foreign visitor?",
      viHint: "Bạn sẽ giới thiệu địa điểm nào ở thành phố mình cho một vị khách nước ngoài?",
      keywords: ["I would definitely recommend", "Located in", "Great atmosphere", "Must-try"],
      sampleAnswer:
        "I would definitely recommend visiting the local riverside walking street in the evening. It's located right in the heart of the city and has a lively, welcoming atmosphere. Visitors can enjoy street performances, take great photos, and sample must-try local snacks while chatting with friendly locals."
    },
    {
      id: "sp-t5",
      categoryId: "travel-places",
      level: "B1-B2",
      question: "Have you ever experienced an unexpected delay or problem while traveling?",
      viHint: "Bạn đã bao giờ gặp sự cố hoặc trễ chuyến ngoài ý muốn khi đi du lịch chưa?",
      keywords: ["Once", "Unfortunately", "Instead of", "Turned out"],
      sampleAnswer:
        "Once, my flight was delayed by almost four hours because of heavy rain. Unfortunately, it meant we missed our dinner reservation. Instead of getting upset, I found a cozy café in the terminal, grabbed a warm drink, and chatted with my travel partner. It actually turned out to be a relaxing start to our vacation."
    },
    {
      id: "sp-t6",
      categoryId: "travel-places",
      level: "A2-B1",
      question: "Do you prefer relaxing beach vacations or active city sightseeing?",
      viHint: "Bạn thích kỳ nghỉ thư giãn ở biển hay đi tham quan khám phá thành phố sôi động?",
      keywords: ["Personally", "I'd rather", "Peaceful", "Recharge my batteries"],
      sampleAnswer:
        "Personally, I'd rather take a relaxing beach vacation whenever I need a real break. Walking along the shore and listening to the waves feels peaceful and helps me recharge my batteries. City trips are exciting too, especially for shopping and food, so I like mixing in one or two days of sightseeing when I have energy."
    },

    /* TOEIC Opinion */
    {
      id: "sp-o1",
      categoryId: "toeic-opinion",
      level: "B1-B2",
      question: "Do you agree that working from home is more productive than working in an office?",
      viHint: "Bạn có đồng ý rằng làm việc tại nhà hiệu quả hơn làm tại văn phòng không?",
      keywords: ["I partly agree", "Saves commuting time", "On the other hand", "Hybrid model"],
      sampleAnswer:
        "I partly agree with that statement. Working from home saves a lot of commuting time and allows people to focus in a quiet space. On the other hand, offices make quick discussions and team bonding much easier. Overall, I think a hybrid model — two days at home and three in the office — gives the best productivity."
    },
    {
      id: "sp-o2",
      categoryId: "toeic-opinion",
      level: "B1-B2",
      question: "Should companies invest more in employee training or offer higher starting salaries?",
      viHint: "Công ty nên đầu tư nhiều hơn vào đào tạo nhân viên hay trả lương khởi điểm cao hơn?",
      keywords: ["In the long run", "Equally important", "For instance", "Employee loyalty"],
      sampleAnswer:
        "While a fair salary attracts talent, I believe investing in employee training brings bigger benefits in the long run. For instance, when staff learn new tools and leadership skills, their performance improves dramatically. Training also shows that the company cares about career growth, which strongly boosts employee loyalty."
    },
    {
      id: "sp-o3",
      categoryId: "toeic-opinion",
      level: "B1-B2",
      question: "Is learning English online more effective than attending a traditional classroom?",
      viHint: "Học tiếng Anh online có hiệu quả hơn đến lớp học truyền thống không?",
      keywords: ["In my experience", "Flexible", "Self-discipline", "Interactive"],
      sampleAnswer:
        "In my experience, online learning can be just as effective — and often more convenient — if you have good self-discipline. You can review lessons anytime, use interactive flashcards, and listen to native speakers daily. Traditional classrooms are great for face-to-face pressure, but combining online tools with regular speaking practice works fastest."
    },
    {
      id: "sp-o4",
      categoryId: "toeic-opinion",
      level: "B2-C1",
      question: "What do you think is the most important quality of a good manager?",
      viHint: "Theo bạn, phẩm chất quan trọng nhất của một người quản lý giỏi là gì?",
      keywords: ["Above all", "Clear communication", "Listens actively", "Motivates the team"],
      sampleAnswer:
        "Above all, I believe clear communication and empathy make a great manager. A strong leader sets clear expectations while listening actively to their team's concerns. Instead of micromanaging, they trust people to solve problems and give constructive feedback. That kind of environment motivates the whole team to do their best work."
    },
    {
      id: "sp-o5",
      categoryId: "toeic-opinion",
      level: "B1-B2",
      question: "Do you think people rely too much on smartphones in their daily lives?",
      viHint: "Bạn có nghĩ mọi người ngày nay đang quá phụ thuộc vào điện thoại thông minh không?",
      keywords: ["Undoubtedly", "Convenient", "However", "Healthy balance"],
      sampleAnswer:
        "Undoubtedly, smartphones have become essential because they are incredibly convenient for maps, banking, and staying connected. However, many people check notifications constantly even during meals with family. I think the key is setting simple boundaries — like turning off non-essential alerts — to keep a healthy balance."
    },
    {
      id: "sp-o6",
      categoryId: "toeic-opinion",
      level: "B1-B2",
      question: "What factor matters most to you when choosing a new job?",
      viHint: "Yếu tố nào quan trọng nhất với bạn khi lựa chọn một công việc mới?",
      keywords: ["The most important factor", "Growth opportunities", "Supportive", "Work-life balance"],
      sampleAnswer:
        "Besides a competitive salary, the most important factor for me is growth opportunities and a supportive team culture. If I can learn from experienced colleagues and see a clear career path, I stay motivated every day. Good work-life balance also matters a lot so I can keep performing well long term."
    },

    /* Real-Life Scenarios */
    {
      id: "sp-r1",
      categoryId: "real-scenarios",
      level: "A2-B1",
      question: "You are stuck in heavy traffic and will be 15 minutes late for a meeting. Leave a polite voice message for your manager.",
      viHint: "Bạn bị kẹt xe và sẽ trễ họp 15 phút. Hãy để lại tin nhắn thoại lịch sự cho quản lý.",
      keywords: ["I'm really sorry", "Stuck in traffic", "I'll be there in", "Please go ahead"],
      sampleAnswer:
        "Hi Alex, I'm really sorry for the short notice, but I'm currently stuck in unexpectedly heavy traffic on the way to the office. It looks like I'll be there in about fifteen minutes. Please go ahead and start the meeting without me, and I'll join quietly as soon as I arrive. Thank you for understanding."
    },
    {
      id: "sp-r2",
      categoryId: "real-scenarios",
      level: "B1-B2",
      question: "A customer calls because their online order arrived two days late. Apologize and offer a helpful solution.",
      viHint: "Khách hàng gọi phàn nàn đơn hàng giao trễ 2 ngày. Hãy xin lỗi và đưa ra hướng xử lý khéo léo.",
      keywords: ["I sincerely apologize", "I completely understand", "To make it up to you", "Right away"],
      sampleAnswer:
        "I sincerely apologize for the delay with your order, and I completely understand how frustrating that must be. I've checked with our delivery partner to make sure this doesn't happen again. To make it up to you, I'd like to refund your shipping fee right away and send a discount voucher for your next purchase. Is there anything else I can assist you with?"
    },
    {
      id: "sp-r3",
      categoryId: "real-scenarios",
      level: "A2-B1",
      question: "A foreign colleague is visiting your city for the first time. Recommend a great local restaurant or café.",
      viHint: "Một đồng nghiệp nước ngoài lần đầu tới thành phố của bạn. Hãy gợi ý một quán ăn hoặc quán cà phê ngon.",
      keywords: ["You should definitely try", "Just around the corner", "The atmosphere is", "I can take you there"],
      sampleAnswer:
        "Welcome to the city! If you have time tonight, you should definitely try a cozy Vietnamese restaurant just around the corner from our office. Their noodle soup and fresh spring rolls are amazing, and the atmosphere is warm and relaxed. If you're free after work, I'd be happy to take you there and order a few local specialties."
    },
    {
      id: "sp-r4",
      categoryId: "real-scenarios",
      level: "A2-B1",
      question: "A friend invited you to a weekend outing, but you are very busy. Politely decline and suggest another time.",
      viHint: "Bạn bè rủ đi chơi cuối tuần nhưng bạn bận. Hãy từ chối khéo và hẹn dịp khác.",
      keywords: ["Thank you so much for", "I'd love to, but", "Unfortunately", "How about next"],
      sampleAnswer:
        "Thank you so much for inviting me! I'd really love to join you guys, but unfortunately I already have a big family commitment this Saturday and a deadline to finish on Sunday. I'm really sorry to miss out. How about next weekend? Let's grab coffee or dinner so we can catch up properly."
    },
    {
      id: "sp-r5",
      categoryId: "real-scenarios",
      level: "B1-B2",
      question: "You are checking into a hotel. Ask the receptionist politely for a quieter room and a late check-out.",
      viHint: "Bạn đang làm thủ tục nhận phòng khách sạn. Hãy lịch sự xin đổi phòng yên tĩnh hơn và trả phòng trễ.",
      keywords: ["Excuse me", "Would it be possible", "I'm a light sleeper", "I'd really appreciate it"],
      sampleAnswer:
        "Excuse me, I have a reservation under my name for two nights. Would it be possible to request a quieter room away from the elevator or main street? I'm a light sleeper and have an early meeting tomorrow. Also, could I arrange a late check-out around two p.m. on Sunday if available? I'd really appreciate it."
    },
    {
      id: "sp-r6",
      categoryId: "real-scenarios",
      level: "B1-B2",
      question: "Explain to a new coworker how to stay organized during their first week at your workplace.",
      viHint: "Hướng dẫn một đồng nghiệp mới cách sắp xếp công việc trong tuần đầu tiên.",
      keywords: ["Welcome to the team", "A helpful tip", "Don't hesitate to", "Take notes"],
      sampleAnswer:
        "Welcome to the team! The first week can feel like a lot of information at once, so a helpful tip is to take short notes during every onboarding session. I also recommend organizing your key links and daily priorities in one simple checklist. Most importantly, don't hesitate to ask questions anytime — everyone here is happy to help."
    }
  ]
};
